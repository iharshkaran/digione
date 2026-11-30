#!/usr/bin/env node

// Copy legacy MongoDB collections into the shared Digione database.
// Dry-run by default. Pass --apply to copy. Pass --cleanup-legacy only after
// the full preflight and destination verification succeed to remove legacy DBs.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import mongodb from "../node_modules/mongodb/lib/index.js";
import bson from "../node_modules/bson/lib/bson.cjs";

const { MongoClient } = mongodb;
const { EJSON } = bson;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TARGET_DB = "Digione";
const APPLY = process.argv.includes("--apply");
const CLEANUP_LEGACY = process.argv.includes("--cleanup-legacy");
const ENV_PATH = path.resolve(__dirname, "../services/auth/.env");
const COLLECTIONS = [
  { sourceDb: "user", name: "users" },
  { sourceDb: "product", name: "products" },
  { sourceDb: "product", name: "productreviews" },
  { sourceDb: "order", name: "orders" },
];
const SOURCE_COLLECTIONS = {
  user: new Set(["users"]),
  product: new Set(["orders", "products", "productreviews"]),
  order: new Set(["orders", "partnerpayments"]),
};

function readMongoUrl() {
  const content = fs.readFileSync(ENV_PATH, "utf8");
  const line = content.split(/\r?\n/).find((entry) => entry.startsWith("MONGODB_URL="));
  if (!line) throw new Error("MONGODB_URL is missing from the auth service environment file");
  return line.slice(line.indexOf("=") + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((name) => [name, sortKeys(value[name])]));
  }
  return value;
}

function key(value) {
  const encoded = EJSON.stringify(value, { relaxed: false });
  return encoded === undefined ? encoded : JSON.stringify(sortKeys(JSON.parse(encoded)));
}

function destinationPreservesSource(source, destination) {
  if (!destination) return false;
  if (key(source) === key(destination)) return true;
  const monotonicFields = new Set(["totalRevenue", "totalSales", "viewCount", "updatedAt"]);
  const fields = [...new Set([...Object.keys(source), ...Object.keys(destination)])];
  for (const field of fields) {
    if (key(source[field]) === key(destination[field])) continue;
    if (!monotonicFields.has(field)) return false;
    if (field === "updatedAt") {
      const sourceTime = source[field] == null ? 0 : new Date(source[field]).getTime();
      const destinationTime = destination[field] == null ? 0 : new Date(destination[field]).getTime();
      if (!Number.isFinite(sourceTime) || !Number.isFinite(destinationTime) || destinationTime < sourceTime) return false;
    } else {
      const sourceValue = Number(source[field] ?? 0);
      const destinationValue = Number(destination[field] ?? 0);
      if (!Number.isFinite(sourceValue) || !Number.isFinite(destinationValue) || destinationValue < sourceValue) return false;
    }
  }
  return true;
}

function findDuplicates(documents, valueFor) {
  const seen = new Set();
  const duplicates = new Set();
  for (const document of documents) {
    const value = valueFor(document);
    if (value == null || value === "") continue;
    const normalized = String(value).toLowerCase();
    if (seen.has(normalized)) duplicates.add(normalized);
    seen.add(normalized);
  }
  return duplicates.size;
}

function assertNoDuplicateUniqueKeys(source) {
  const users = source.get("user.users") || [];
  const products = source.get("product.products") || [];
  const reviews = source.get("product.productreviews") || [];
  const userEmails = findDuplicates(users, (doc) => doc.email);
  const partnerSlugs = findDuplicates(users, (doc) => doc.partnerProfile?.slug);
  const productSlugs = findDuplicates(products, (doc) => doc.slug);
  const reviewPairs = new Set();
  let duplicateReviewPairs = 0;
  for (const review of reviews) {
    const pair = `${key(review.productId)}:${key(review.reviewerId)}`;
    if (reviewPairs.has(pair)) duplicateReviewPairs += 1;
    reviewPairs.add(pair);
  }
  if (userEmails || partnerSlugs || productSlugs || duplicateReviewPairs) {
    throw new Error("Source data contains duplicate values for a destination unique index; migration stopped");
  }
}

function checkReferences(source) {
  const users = source.get("user.users") || [];
  const products = source.get("product.products") || [];
  const orders = source.get("order.orders") || [];
  const reviews = source.get("product.productreviews") || [];
  const userIds = new Set(users.map((doc) => key(doc._id)));
  const productIds = new Set(products.map((doc) => key(doc._id)));
  const summary = {
    productsMissingSeller: products.filter((doc) => !userIds.has(key(doc.partnerId))).length,
    ordersMissingProduct: orders.filter((doc) => !productIds.has(key(doc.productId))).length,
    ordersMissingSeller: orders.filter((doc) => !userIds.has(key(doc.partnerId))).length,
    reviewsMissingProduct: reviews.filter((doc) => !productIds.has(key(doc.productId))).length,
    reviewsWithoutMatchingUser: reviews.filter((doc) => !userIds.has(key(doc.reviewerId))).length,
  };
  if (summary.productsMissingSeller || summary.ordersMissingProduct || summary.ordersMissingSeller || summary.reviewsMissingProduct) {
    throw new Error("A required seller/product reference is orphaned; migration stopped");
  }
  return summary;
}

async function main() {
  const client = new MongoClient(readMongoUrl(), { serverSelectionTimeoutMS: 15000 });
  try {
    await client.connect();

    const source = new Map();
    const sourceInventory = {};
    for (const [databaseName, allowedCollections] of Object.entries(SOURCE_COLLECTIONS)) {
      const database = client.db(databaseName);
      const collectionNames = await database.listCollections({}, { nameOnly: true }).toArray();
      sourceInventory[databaseName] = {};
      for (const entry of collectionNames) {
        const collection = database.collection(entry.name);
        const documents = await collection.find({}).toArray();
        sourceInventory[databaseName][entry.name] = documents.length;
        if (!allowedCollections.has(entry.name) && documents.length > 0) {
          throw new Error(`Unexpected non-empty source collection ${databaseName}.${entry.name}; migration stopped`);
        }
        source.set(`${databaseName}.${entry.name}`, documents);
      }
    }

    const migratedCollections = new Set(COLLECTIONS.map((entry) => `${entry.sourceDb}.${entry.name}`));
    for (const [sourceName, documents] of source) {
      if (documents.length && !migratedCollections.has(sourceName)) {
        throw new Error(`Legacy collection ${sourceName} contains ${documents.length} documents and is not part of the verified Digione migration; cleanup stopped`);
      }
    }

    assertNoDuplicateUniqueKeys(source);
    const referenceCheck = checkReferences(source);
    const target = client.db(TARGET_DB);
    const work = [];
    const conflicts = [];
    for (const entry of COLLECTIONS) {
      const sourceDocuments = source.get(`${entry.sourceDb}.${entry.name}`) || [];
      const targetCollection = target.collection(entry.name);
      const targetDocuments = await targetCollection.find({}).toArray();
      const targetById = new Map(targetDocuments.map((doc) => [key(doc._id), doc]));
      const toInsert = [];
      for (const document of sourceDocuments) {
        const existing = targetById.get(key(document._id));
        if (existing) {
          if (!destinationPreservesSource(document, existing)) {
            const fields = [...new Set([...Object.keys(existing), ...Object.keys(document)])]
              .filter((field) => key(existing[field]) !== key(document[field]));
            conflicts.push({ collection: entry.name, idHash: crypto.createHash("sha256").update(key(document._id)).digest("hex").slice(0, 12), fields });
          }
        } else {
          toInsert.push(document);
        }
      }
      work.push({ ...entry, sourceDocuments, targetCollection, toInsert });
    }

    if (conflicts.length) {
      console.log(JSON.stringify({ mode: CLEANUP_LEGACY ? "cleanup-preflight" : APPLY ? "apply-preflight" : "dry-run", conflictCount: conflicts.length, conflicts }, null, 2));
      throw new Error("Source and Digione contain conflicting documents with the same _id; migration and cleanup stopped");
    }

    const counts = Object.fromEntries(work.map((entry) => [
      `${entry.sourceDb}.${entry.name} -> ${TARGET_DB}.${entry.name}`,
      { source: entry.sourceDocuments.length, alreadyPresent: entry.sourceDocuments.length - entry.toInsert.length, toCopy: entry.toInsert.length },
    ]));
    console.log(JSON.stringify({ mode: CLEANUP_LEGACY ? "cleanup-preflight" : APPLY ? "apply" : "dry-run", sourceInventory, counts, referenceCheck }, null, 2));
    if (!APPLY && !CLEANUP_LEGACY) {
      console.log("Dry run only. Re-run with --apply to copy; source data will remain untouched.");
      return;
    }

    for (const entry of work) {
      if (!entry.toInsert.length) continue;
      const operations = entry.toInsert.map((document) => ({
        updateOne: {
          filter: { _id: document._id },
          update: { $setOnInsert: document },
          upsert: true,
        },
      }));
      await entry.targetCollection.bulkWrite(operations, { ordered: true });
    }

    const verification = {};
    for (const entry of work) {
      const verified = await entry.targetCollection.find({ _id: { $in: entry.sourceDocuments.map((doc) => doc._id) } }).toArray();
      const verifiedById = new Map(verified.map((doc) => [key(doc._id), doc]));
      const mismatches = entry.sourceDocuments.filter((doc) => !destinationPreservesSource(doc, verifiedById.get(key(doc._id))));
      const targetCount = await entry.targetCollection.estimatedDocumentCount();
      if (mismatches.length) throw new Error(`Post-copy verification failed for ${TARGET_DB}.${entry.name}`);
      verification[`${TARGET_DB}.${entry.name}`] = {
        sourceDocumentsVerified: verified.length,
        sourceDocumentsExpected: entry.sourceDocuments.length,
        destinationCollectionDocuments: targetCount,
        sourceDataPreserved: true,
      };
    }
    const destinationSnapshot = new Map([
      ["user.users", await target.collection("users").find({}).toArray()],
      ["product.products", await target.collection("products").find({}).toArray()],
      ["product.productreviews", await target.collection("productreviews").find({}).toArray()],
      ["order.orders", await target.collection("orders").find({}).toArray()],
    ]);
    const destinationReferenceCheck = checkReferences(destinationSnapshot);
    const destinationCounts = Object.fromEntries(await Promise.all(
      ["users", "products", "productreviews", "orders"].map(async (name) => [name, await target.collection(name).countDocuments()])
    ));
    console.log(JSON.stringify({ verification, destinationCounts, destinationReferenceCheck, sourceDataDeleted: false }, null, 2));

    if (CLEANUP_LEGACY) {
      // Re-read source documents immediately before deletion and compare each
      // source row with Digione. This guards against writes during the audit.
      for (const entry of work) {
        const current = await client.db(entry.sourceDb).collection(entry.name).find({}).toArray();
        if (current.length !== entry.sourceDocuments.length) throw new Error(`Legacy source ${entry.sourceDb}.${entry.name} changed during verification; cleanup stopped`);
        const targetRows = await target.collection(entry.name).find({ _id: { $in: current.map((doc) => doc._id) } }).toArray();
        const targetById = new Map(targetRows.map((doc) => [key(doc._id), doc]));
        if (current.some((doc) => !destinationPreservesSource(doc, targetById.get(key(doc._id))))) throw new Error(`Final content verification failed for ${entry.sourceDb}.${entry.name}; cleanup stopped`);
      }
      for (const databaseName of Object.keys(SOURCE_COLLECTIONS)) await client.db(databaseName).dropDatabase();
      console.log(JSON.stringify({ legacyDatabasesRemoved: Object.keys(SOURCE_COLLECTIONS), sourceDataDeleted: true }, null, 2));
    }
  } finally {
    await client.close().catch(() => {});
  }
}

main().catch((error) => {
  console.error("Migration stopped:", error.message);
  process.exitCode = 1;
});
