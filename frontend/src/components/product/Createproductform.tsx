import { useState } from "react";
import { ArrowLeft, FileText, SlidersHorizontal, CloudUpload, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import ProductLinksEditor from "./Productlinkseditor";
import ProductPreviewCard from "./Productpreviewcard";
import { PRODUCT_TYPES, type Product, type ProductFaq, type ProductLinkItem, type ProductStatus, type ProductType } from "./Types";
import api from "@/utils/axios";
import { compressProductImage } from "@/utils/compressImage";

interface CreateProductFormProps {
  onCreate: (product: Product) => void;
  onCancel: () => void;
}

export default function CreateProductForm({ onCreate, onCancel }: CreateProductFormProps) {
  // One state per field keeps this easy to follow for anyone new to the file.
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<ProductType | "">("");
  const [price, setPrice] = useState("");
  const [links, setLinks] = useState<ProductLinkItem[]>([]);
  const [status, setStatus] = useState<ProductStatus>("draft");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [sampleDownloadUrl, setSampleDownloadUrl] = useState("");
  const [includedFiles, setIncludedFiles] = useState("");
  const [fileFormats, setFileFormats] = useState("");
  const [features, setFeatures] = useState("");
  const [compatibility, setCompatibility] = useState("");
  const [setupInstructions, setSetupInstructions] = useState("");
  const [faqs, setFaqs] = useState<ProductFaq[]>([]);
  const [supportEmail, setSupportEmail] = useState("");
  const [updatesPolicy, setUpdatesPolicy] = useState("");
  const [refundPolicy, setRefundPolicy] = useState("");
  const [uploading, setUploading] = useState(false);

  const uploadThumbnail = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressProductImage(file);
      const { data } = await api.post("/api/product/upload-image", compressed, { headers: { "Content-Type": compressed.type } });
      setThumbnailUrl(data.imageUrl);
    } catch (error: any) {
      alert(error?.response?.data?.message ?? error?.message ?? "Thumbnail upload failed. Check ImageKit configuration and server connection.");
    } finally { setUploading(false); }
  };

  const uploadPreviewImages = async (files: FileList | null) => {
    if (!files?.length) return;
    const selected = Array.from(files).slice(0, Math.max(0, 6 - previewImages.length));
    if (!selected.length) {
      alert("You can add up to 6 preview screenshots.");
      return;
    }
    setUploading(true);
    const uploaded: string[] = [];
    try {
      for (const file of selected) {
        const compressed = await compressProductImage(file);
        const { data } = await api.post("/api/product/upload-image", compressed, { headers: { "Content-Type": compressed.type } });
        uploaded.push(data.imageUrl);
      }
      setPreviewImages((current) => [...current, ...uploaded]);
    } catch (error: any) {
      alert(error?.response?.data?.message ?? error?.message ?? "Screenshot upload failed.");
    } finally { setUploading(false); }
  };

  const handleSubmit = () => {
    if (!title || !slug || !description || !type || !price) {
      alert("Please fill all required fields.");
      return;
    }

    // No _id here — the backend creates it when the product is saved.
    onCreate({
      title,
      slug,
      description,
      thumbnailUrl,
      demoUrl,
      previewImages,
      sampleDownloadUrl,
      includedFiles,
      fileFormats,
      features,
      compatibility,
      setupInstructions,
      faqs: faqs.filter((faq) => faq.question.trim() && faq.answer.trim()),
      supportEmail,
      updatesPolicy,
      refundPolicy,
      type,
      price: Number(price),
      links,
      status,
    });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      {/* Header */}
      <div className="flex items-start gap-3 mb-6">
        <button
          onClick={onCancel}
          className="h-9 w-9 shrink-0 rounded-md border bg-white flex items-center justify-center hover:bg-slate-50 mt-0.5"
        >
          <ArrowLeft className="h-4 w-4 text-slate-600" />
        </button>
        <div>
          <p className="text-sm text-slate-400 mb-1">Product &gt; Create</p>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Create Product</h1>
          <p className="text-slate-500 mt-1 text-sm sm:text-base">
            Add your digital product details to the catalog.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-2 rounded-xl border bg-white shadow-sm">
          <div className="p-4 sm:p-8 space-y-8 sm:space-y-10">
            {/* Basic Info */}
            <section className="space-y-5">
              <div className="flex items-center gap-2 border-b pb-3">
                <FileText className="h-4 w-4 text-indigo-600" />
                <h2 className="text-lg font-semibold text-slate-900">Basic Info</h2>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="title">
                  Product Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="title"
                  placeholder="e.g. Advanced Metrics Dashboard"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="slug">
                  Slug <span className="text-red-500">*</span>
                </Label>
                <div className="flex items-center rounded-md border bg-white overflow-hidden focus-within:ring-1 focus-within:ring-indigo-500">
                  <span className="pl-2 sm:pl-3 text-xs sm:text-sm text-slate-400 whitespace-nowrap bg-slate-50 self-stretch flex items-center pr-2 sm:pr-3 border-r">
                    sellora.ai/products/
                  </span>
                  <Input
                    id="slug"
                    placeholder="advanced-metrics"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="border-0 focus-visible:ring-0 shadow-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="description">
                  Description <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="description"
                  rows={5}
                  placeholder="Briefly describe the product..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="border-b pb-3 text-lg font-semibold">Thumbnail &amp; demo</h2>
              <div className="space-y-2">
                <Label htmlFor="thumbnail">Product thumbnail</Label>
                <Input id="thumbnail" type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => uploadThumbnail(event.target.files?.[0])} disabled={uploading} />
                <p className="text-xs text-slate-500">Large images are resized and compressed before ImageKit upload. {uploading ? "Processing and uploading…" : "PNG, JPEG or WebP supported."}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="demoUrl">Demo URL</Label>
                <Input id="demoUrl" type="url" placeholder="YouTube, Vimeo, or live demo URL" value={demoUrl} onChange={(event) => setDemoUrl(event.target.value)} />
                <p className="text-xs text-slate-500">YouTube and Vimeo videos appear in the product preview. Other URLs open as a demo link.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="previewImages">Product screenshots (up to 6)</Label>
                <Input id="previewImages" type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(event) => { void uploadPreviewImages(event.target.files); event.target.value = ""; }} disabled={uploading || previewImages.length >= 6} />
                <div className="flex flex-wrap gap-2">
                  {previewImages.map((image, index) => (
                    <div key={`${image}-${index}`} className="relative h-16 w-24 overflow-hidden rounded-md border">
                      <img src={image} alt={`Preview screenshot ${index + 1}`} className="h-full w-full object-cover" />
                      <button type="button" aria-label={`Remove screenshot ${index + 1}`} onClick={() => setPreviewImages((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-slate-700"><X className="h-3 w-3" /></button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sampleDownloadUrl">Free downloadable sample URL</Label>
                <Input id="sampleDownloadUrl" type="url" placeholder="Public sample PDF/file link" value={sampleDownloadUrl} onChange={(event) => setSampleDownloadUrl(event.target.value)} />
                <p className="text-xs text-slate-500">Use a public link to a small sample buyers can access before purchasing.</p>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="border-b pb-3 text-lg font-semibold">What&apos;s included</h2>
              <div className="space-y-2"><Label htmlFor="includedFiles">Files and deliverables</Label><Textarea id="includedFiles" rows={3} placeholder="One item per line, e.g. PDF workbook&#10;Source files&#10;Setup guide" value={includedFiles} onChange={(event) => setIncludedFiles(event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="fileFormats">File formats</Label><Input id="fileFormats" placeholder="PDF, ZIP, Figma, MP4…" value={fileFormats} onChange={(event) => setFileFormats(event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="features">Features</Label><Textarea id="features" rows={3} placeholder="One feature per line" value={features} onChange={(event) => setFeatures(event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="compatibility">Compatibility</Label><Input id="compatibility" placeholder="Windows, macOS, Figma, Notion…" value={compatibility} onChange={(event) => setCompatibility(event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="setupInstructions">Setup instructions</Label><Textarea id="setupInstructions" rows={3} placeholder="Tell buyers how to get started" value={setupInstructions} onChange={(event) => setSetupInstructions(event.target.value)} /></div>
            </section>

            <section className="space-y-4">
              <h2 className="border-b pb-3 text-lg font-semibold">FAQ &amp; support</h2>
              <div className="space-y-2"><Label htmlFor="supportEmail">Support email</Label><Input id="supportEmail" type="email" placeholder="support@example.com" value={supportEmail} onChange={(event) => setSupportEmail(event.target.value)} /></div>
              {faqs.map((faq, index) => (
                <div key={index} className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-center justify-between"><Label>FAQ {index + 1}</Label><button type="button" onClick={() => setFaqs((items) => items.filter((_, itemIndex) => itemIndex !== index))} className="text-sm text-red-600">Remove</button></div>
                  <Input aria-label={`FAQ ${index + 1} question`} placeholder="Question" value={faq.question} onChange={(event) => setFaqs((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, question: event.target.value } : item))} />
                  <Textarea aria-label={`FAQ ${index + 1} answer`} placeholder="Answer" rows={2} value={faq.answer} onChange={(event) => setFaqs((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, answer: event.target.value } : item))} />
                </div>
              ))}
              <Button type="button" variant="outline" onClick={() => setFaqs((items) => [...items, { question: "", answer: "" }])}>Add FAQ</Button>
              <div className="space-y-2"><Label htmlFor="updatesPolicy">Updates policy</Label><Textarea id="updatesPolicy" rows={2} placeholder="Explain whether and how updates are provided" value={updatesPolicy} onChange={(event) => setUpdatesPolicy(event.target.value)} /></div>
              <div className="space-y-2"><Label htmlFor="refundPolicy">Refund policy</Label><Textarea id="refundPolicy" rows={2} placeholder="State your refund terms clearly" value={refundPolicy} onChange={(event) => setRefundPolicy(event.target.value)} /></div>
            </section>

            {/* Product Details */}
            <section className="space-y-5">
              <div className="flex items-center gap-2 border-b pb-3">
                <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
                <h2 className="text-lg font-semibold text-slate-900">Product Details</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <Label>
                    Category <span className="text-red-500">*</span>
                  </Label>
                  <Select value={type} onValueChange={(value) => setType(value as ProductType)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {PRODUCT_TYPES.map((productType) => (
                        <SelectItem key={productType.value} value={productType.value}>
                          {productType.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="price">
                    Price (INR) <span className="text-red-500">*</span>
                  </Label>
                  <div className="flex items-center rounded-md border bg-white overflow-hidden focus-within:ring-1 focus-within:ring-indigo-500">
                    <span className="pl-3 pr-2 text-sm text-slate-400">₹</span>
                    <Input
                      id="price"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className="border-0 focus-visible:ring-0 shadow-none pl-0"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Guidance note before Product Links */}
            <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-4 py-3.5 flex gap-3">
              <CloudUpload className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-slate-900">Where do I host my product files?</p>
                <p className="text-slate-500 mt-0.5">
                  Add the resource URL below and choose an access mode for each link. For view-only PDFs,
                  use an embeddable viewer link and turn off download/print/copy in the file host settings.
                </p>
              </div>
            </div>

            <ProductLinksEditor links={links} onChange={setLinks} />

            {/* Status */}
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-900 border-b pb-3">Status</h2>
              <RadioGroup
                value={status}
                onValueChange={(value) => setStatus(value as ProductStatus)}
                className="flex items-center gap-6"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="draft" id="draft" />
                  <Label htmlFor="draft" className="font-normal cursor-pointer">
                    Draft
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="published" id="published" />
                  <Label htmlFor="published" className="font-normal cursor-pointer">
                    Published
                  </Label>
                </div>
              </RadioGroup>
            </section>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 border-t px-4 sm:px-8 py-5 bg-slate-50 rounded-b-xl">
            <Button variant="outline" onClick={onCancel} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700 w-full sm:w-auto"
              onClick={handleSubmit}
            >
              Create Product
            </Button>
          </div>
        </div>

        {/* Live preview */}
        <div>
          <ProductPreviewCard
            title={title}
            price={Number(price) || 0}
            type={type}
            description={description}
            status={status}
            thumbnailUrl={thumbnailUrl}
          />
        </div>
      </div>
    </div>
  );
}
