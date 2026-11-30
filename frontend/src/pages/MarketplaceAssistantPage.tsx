import { useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowUp, Bot, BookOpen, RotateCcw, Sparkles, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import MarketplaceProductCard from "@/components/product/MarketplaceProductCard";
import LearningPathPlanner from "@/components/product/LearningPathPlanner";
import type { Product } from "@/components/product/Types";
import { PRODUCT_TYPE_META } from "@/components/product/Productmeta";
import { usePublicProducts } from "@/hooks/usePublicData";
import type { RootState } from "@/redux/store";
import api from "@/utils/axios";

type Message = {
  id: number;
  role: "assistant" | "user";
  text: string;
  products?: Product[];
};

const starterPrompts = [
  "Find a React template under ₹1,000",
  "Show me useful source code",
  "I need a course for beginners",
];

const stopWords = new Set([
  "a", "an", "and", "the", "for", "with", "under", "below", "less", "than", "upto", "up", "to",
  "need", "want", "find", "show", "me", "product", "products", "please", "in", "of", "on", "i", "my",
  "is", "it", "this", "that", "best", "good", "digital", "course", "courses", "class", "tutorial",
  "template", "templates", "source", "code", "ebook", "book", "ui", "kit", "software", "app", "tool",
  "tools", "prompt", "only", "cheaper", "cheapest", "lower", "price", "more", "like", "same", "but",
  "what", "about", "change", "any", "available", "recommend", "recommendation", "looking", "something",
  "do", "does", "did", "you", "your", "are", "have", "has", "can", "could", "would", "should", "there",
  "koi", "ka", "ke", "ki", "hai", "hain", "ho", "kya", "chahiye", "mujhe", "mujhko", "mera", "meri",
  "mere", "dikhao", "batao", "btao", "karo", "kuch", "accha", "acha", "achha", "kaunsa", "kaunsi",
  "kaise", "kaisa", "kaha", "kahaan", "mein", "mai", "main", "se", "ko", "aur", "ya", "par", "bas",
  "sirf", "lo", "do", "dekh", "dekho", "sakta", "sakti", "sakte", "mil", "milega", "milegi", "liye",
  "seekhne", "sikhne", "wala", "wali", "wale",
]);
const relatedTerms: Record<string, string[]> = {
  backend: ["backend", "back end", "server", "server side", "api", "rest", "node", "express"],
  "back-end": ["backend", "back end", "server", "server side", "api", "rest", "node", "express"],
  "server-side": ["backend", "back end", "server", "server side", "api", "rest", "node", "express"],
  nodejs: ["nodejs", "node js", "node", "express"],
  frontend: ["frontend", "front end", "client side", "ui", "react", "web interface"],
  "front-end": ["frontend", "front end", "client side", "ui", "react", "web interface"],
  api: ["api", "rest", "endpoint", "http"],
};

function editDistanceWithTranspositions(left: string, right: string) {
  const rows = Array.from({ length: left.length + 1 }, () => Array<number>(right.length + 1).fill(0));
  for (let i = 0; i <= left.length; i += 1) rows[i][0] = i;
  for (let j = 0; j <= right.length; j += 1) rows[0][j] = j;

  for (let i = 1; i <= left.length; i += 1) {
    for (let j = 1; j <= right.length; j += 1) {
      const substitutionCost = left[i - 1] === right[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + substitutionCost,
      );
      if (i > 1 && j > 1 && left[i - 1] === right[j - 2] && left[i - 2] === right[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[left.length][right.length];
}

function isLikelyTypoMatch(term: string, candidate: string) {
  if (term.length < 5 || candidate.length < 5) return false;
  const maxDistance = Math.min(term.length, candidate.length) >= 6 ? 2 : 1;
  if (Math.abs(term.length - candidate.length) > maxDistance) return false;
  return editDistanceWithTranspositions(term, candidate) <= maxDistance;
}

function matchProducts(query: string, products: Product[]) {
  const normalized = query.toLowerCase().replace(/\bback[\s-]?end\b/g, "backend").replace(/\bfront[\s-]?end\b/g, "frontend");
  const hasUsdBudget = /\$\s*\d/.test(normalized);
  const budgetMatch = hasUsdBudget ? null : normalized.match(/(?:under|below|less than|upto|up to|max(?:imum)?|budget(?: of)?)[^\d]{0,12}(\d[\d,]*(?:\.\d+)?)/i);
  const maxPrice = budgetMatch ? Number(budgetMatch[1].replaceAll(",", "")) : null;
  const terms = normalized
    .replace(/(?:under|below|less than|upto|up to|max(?:imum)?|budget(?: of)?)[^\d]{0,12}\d[\d,]*(?:\.\d+)?/gi, " ")
    .replace(/[^a-z0-9-]+/g, " ")
    .split(/\s+/)
    .filter((term) => term.length > 1 && !stopWords.has(term));
  const requestedTypes: Product["type"][] = [];
  if (/\b(course|courses|class|tutorial)\b/.test(normalized)) requestedTypes.push("course");
  if (/\b(source code|repository|repo)\b/.test(normalized)) requestedTypes.push("source-code");
  if (/\b(template|templates)\b/.test(normalized)) requestedTypes.push("template");
  if (/\b(ebook|e-book|book|guide)\b/.test(normalized)) requestedTypes.push("ebook");
  if (/\b(ui kit|design kit)\b/.test(normalized)) requestedTypes.push("ui-kit");
  if (/\b(prompt|prompts)\b/.test(normalized)) requestedTypes.push("ai-prompt");
  if (/\b(software|app|tool)\b/.test(normalized)) requestedTypes.push("software");

  const candidates = products
    .filter((product) => product.status === "published" && (!requestedTypes.length || requestedTypes.includes(product.type)) && (maxPrice === null || product.price <= maxPrice))
    .map((product) => {
      const searchable = [
        product.title,
        product.description,
        product.type,
        PRODUCT_TYPE_META[product.type]?.label,
        product.features,
        product.compatibility,
        product.includedFiles,
        product.fileFormats,
      ].filter(Boolean).join(" ").toLowerCase();
      const searchableWords = searchable.match(/[a-z0-9]+/g) ?? [];
      const hits = terms.reduce((count, term) => count + ((relatedTerms[term] ?? [term]).some((variant) =>
        searchable.includes(variant) || searchableWords.some((word) => isLikelyTypoMatch(variant, word))
      ) ? 1 : 0), 0);
      const score = terms.length ? hits / terms.length : 0;
      return { product, hits, score };
    })
    .filter(({ hits, score }) => terms.length === 0 || hits > 0 && (terms.length <= 2 ? hits === terms.length : score >= 0.5 && hits >= 2))
    .sort((a, b) => b.score - a.score || (b.product.totalSales ?? 0) - (a.product.totalSales ?? 0) || a.product.price - b.product.price)
    .slice(0, 3)
    .map(({ product }) => product);

  return { matches: candidates, maxPrice };
}

function answerFor(query: string, products: Product[]) {
  const { matches, maxPrice } = matchProducts(query, products);
  if (!products.some((product) => product.status === "published")) {
    return { text: "The marketplace catalog is still loading or has no published products yet. Please try again in a moment.", products: [] as Product[] };
  }
  if (!matches.length) {
    return {
      text: maxPrice !== null
        ? `I couldn't find a listed product under ₹${maxPrice.toLocaleString("en-IN")} that matches this request. Try a higher budget or a broader category.`
        : "I couldn't find a close match in the current catalog. Try another category, technology, or budget.",
      products: [] as Product[],
    };
  }
  return {
    text: `Here ${matches.length === 1 ? "is a close match" : "are the closest matches"} from the SelloraAI catalog${maxPrice !== null ? ` within ₹${maxPrice.toLocaleString("en-IN")}` : ""}. You can refine your request with a technology, format, or budget.`,
    products: matches,
  };
}

export default function MarketplaceAssistantPage() {
  const navigate = useNavigate();
  const { products, loading } = usePublicProducts();
  const creators = useSelector((state: RootState) => state.publicPartners.partners);
  const [messages, setMessages] = useState<Message[]>([{ id: 0, role: "assistant", text: "Tell me what you're looking for and I'll find the closest products listed in our marketplace." }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [plannerMode, setPlannerMode] = useState(false);
  const nextId = useRef(1);
  const publishedProducts = useMemo(() => products.filter((product) => product.status === "published"), [products]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || busy || loading) return;
    setInput("");
    setBusy(true);
    const userId = nextId.current++;
    const assistantId = nextId.current++;
    const startsNewTopic = /\b(course|courses|class|tutorial|template|source code|ebook|e-book|ui kit|software|app|website|dashboard|prompt pack)\b/i.test(text);
    const meaningfulTerms = text
      .toLowerCase()
      .replace(/(?:under|below|less than|upto|up to|max(?:imum)?|budget(?: of)?)[^\d]{0,12}\d[\d,]*(?:\.\d+)?/gi, " ")
      .replace(/[^a-z0-9-]+/g, " ")
      .split(/\s+/)
      .filter((term) => term.length > 1 && !stopWords.has(term));
    const startsStandaloneSearch = startsNewTopic || meaningfulTerms.length > 0;
    const previousPrompts = messages.filter((message) => message.role === "user").map((message) => message.text).join(" ");
    const searchContext = startsStandaloneSearch
      ? ""
      : previousPrompts.replace(/(?:under|below|less than|upto|up to|max(?:imum)?|budget(?: of)?)[^\d]{0,12}\d[\d,]*(?:\.\d+)?/gi, " ");
    const searchQuery = `${searchContext} ${text}`.trim();
    setMessages((current) => [...current, { id: userId, role: "user", text }]);
    try {
      const { data } = await api.post("/api/ai/assistant", {
        query: searchQuery,
        products: publishedProducts.slice(0, 50).map((product) => ({
          id: product._id ?? product.slug,
          title: product.title,
          description: product.description,
          type: product.type,
          price: product.price,
          features: product.features,
          compatibility: product.compatibility,
          includedFiles: product.includedFiles,
          fileFormats: product.fileFormats,
        })),
      });
      const productsById = new Map(publishedProducts.map((product) => [product._id ?? product.slug, product]));
      const matchedProducts = Array.isArray(data.productIds)
        ? data.productIds.flatMap((id: unknown) => typeof id === "string" && productsById.has(id) ? [productsById.get(id)!] : [])
        : [];
      setMessages((current) => [...current, {
        id: assistantId,
        role: "assistant",
        text: typeof data.message === "string" ? data.message : "Here are the closest matches from the catalog.",
        products: matchedProducts,
      }]);
    } catch (error) {
      console.error("Groq product assistant request failed:", error);
      const answer = answerFor(searchQuery, publishedProducts);
      setMessages((current) => [...current, {
        id: assistantId,
        role: "assistant",
        ...answer,
        text: `Groq is unavailable right now, so I searched the catalog directly. ${answer.text}`,
      }]);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendMessage(input);
  };

  const restart = () => {
    nextId.current = 1;
    setMessages([{ id: 0, role: "assistant", text: "Tell me what you're looking for and I'll find the closest products listed in our marketplace." }]);
    setInput("");
  };

  return (
    <main className="min-h-[calc(100vh-72px)] bg-[#f5f5f7] text-slate-900">
      <div className="mx-auto flex min-h-[calc(100vh-72px)] max-w-5xl flex-col px-4 sm:px-6">
        <header className="flex flex-wrap items-center justify-center gap-3 pt-8 sm:justify-between">
          <div className="inline-flex items-center gap-2 rounded-full border border-white bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm">
            <Sparkles className="h-4 w-4 text-violet-600" /> SelloraAI marketplace assistant <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs text-violet-700">Groq</span>
          </div>
          <Button type="button" variant={plannerMode ? "outline" : "default"} onClick={() => setPlannerMode((current) => !current)} className="rounded-full bg-violet-700 text-white hover:bg-violet-800 data-[variant=outline]:bg-white data-[variant=outline]:text-violet-700 data-[variant=outline]:hover:bg-violet-50">
            <BookOpen className="h-4 w-4" /> {plannerMode ? "Product finder" : "Build a learning path"}
          </Button>
        </header>

        {plannerMode ? (
          <section className="mx-auto w-full flex-1 py-8">
            <LearningPathPlanner products={publishedProducts} loading={loading} onBack={() => setPlannerMode(false)} onOpenProduct={(slug) => navigate(`/products/${slug}`)} />
          </section>
        ) : <section aria-label="Product assistant conversation" className="mx-auto flex w-full max-w-3xl flex-1 flex-col py-8">
          {messages.length === 1 && (
            <div className="mb-8 mt-auto text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                <Bot className="h-7 w-7" />
              </div>
              <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">Find the right digital product</h1>
              <p className="mx-auto mt-3 max-w-xl text-slate-600">Describe what you need. I’ll search the products creators have listed and show relevant matches.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {starterPrompts.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => sendMessage(prompt)} disabled={loading} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-600 transition hover:border-violet-300 hover:text-violet-700 disabled:cursor-wait disabled:opacity-50">
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-7">
            {messages.map((message) => (
              <article key={message.id} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                {message.role === "assistant" && <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white"><Sparkles className="h-4 w-4" /></div>}
                <div className={`min-w-0 max-w-[min(100%,42rem)] ${message.role === "user" ? "rounded-2xl rounded-tr-sm bg-slate-900 px-5 py-3 text-white" : "flex-1"}`}>
                  <p className={`${message.role === "assistant" ? "rounded-2xl rounded-tl-sm border border-white bg-white px-5 py-3.5 text-slate-700 shadow-sm" : "text-sm sm:text-base"}`}>{message.text}</p>
                  {message.products && message.products.length > 0 && (
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {message.products.map((product) => (
                        <MarketplaceProductCard
                          key={product._id ?? product.slug}
                          product={product}
                          creatorName={creators.find((creator) => creator._id === product.partnerId)?.name}
                          onClick={() => navigate(`/products/${product.slug}`)}
                        />
                      ))}
                    </div>
                  )}
                </div>
                {message.role === "user" && <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700"><UserRound className="h-4 w-4" /></div>}
              </article>
            ))}
            {busy && <div className="flex items-center gap-3 text-sm text-slate-500"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white"><Sparkles className="h-4 w-4" /></div>Searching published products…</div>}
          </div>

          {messages.length > 1 && <button type="button" onClick={restart} className="mt-7 inline-flex self-center items-center gap-2 rounded-full px-3 py-2 text-sm text-slate-500 hover:bg-white hover:text-slate-800"><RotateCcw className="h-4 w-4" /> Start a new search</button>}
        </section>}

        {!plannerMode && <div className="sticky bottom-0 -mx-4 border-t border-slate-200/70 bg-[#f5f5f7]/95 px-4 pb-5 pt-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:px-0">
          <form onSubmit={handleSubmit} className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-md shadow-slate-200/60 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
            <Input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Describe a product, stack, or budget…" aria-label="Describe the product you are looking for" className="h-11 border-0 bg-transparent shadow-none focus-visible:ring-0" disabled={busy || loading} />
            {messages.length > 1 && <Button type="button" variant="ghost" size="icon" onClick={restart} aria-label="Start a new search" className="shrink-0 text-slate-500"><RotateCcw className="h-4 w-4" /></Button>}
            <Button type="submit" size="icon" disabled={!input.trim() || busy || loading} aria-label="Search products" className="h-10 w-10 shrink-0 rounded-xl bg-violet-600 hover:bg-violet-700"><ArrowUp className="h-5 w-5" /></Button>
          </form>
          <p className="mt-2 text-center text-xs text-slate-400">{loading ? "Loading marketplace catalog…" : `${publishedProducts.length} published products available`} · recommendations use listed products · prices in INR</p>
        </div>}
      </div>
    </main>
  );
}
