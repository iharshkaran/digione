import { Plus, Trash2, Link2, Upload } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { ProductLinkItem } from "./Types";
import { useState } from "react";
import api from "@/utils/axios";
import { toast } from "sonner";

interface ProductLinksEditorProps {
  links: ProductLinkItem[];
  onChange: (links: ProductLinkItem[]) => void;
}

export default function ProductLinksEditor({ links, onChange }: ProductLinksEditorProps) {
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);

  const updateLink = (index: number, key: keyof ProductLinkItem, value: string) => {
    const updatedLinks = [...links];
    updatedLinks[index] = { ...updatedLinks[index], [key]: value };
    onChange(updatedLinks);
  };

  const addLink = () => onChange([...links, { title: "", url: "", accessMode: "view" }]);
  const removeLink = (index: number) => onChange(links.filter((_, i) => i !== index));

  const uploadFile = async (index: number, file?: File) => {
    if (!file) return;
    setUploadingIndex(index);
    try {
      const { data } = await api.post("/api/product/upload-file", file, {
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "X-File-Name": encodeURIComponent(file.name),
        },
      });
      const updatedLinks = [...links];
      updatedLinks[index] = {
        ...updatedLinks[index],
        title: updatedLinks[index].title || file.name,
        url: data.fileUrl,
      };
      onChange(updatedLinks);
      toast.success(`${file.name} uploaded`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "File upload failed. Please try again.");
    } finally {
      setUploadingIndex(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-2">
          <Link2 className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">Product Links</h2>
        </div>
        <button
          type="button"
          onClick={addLink}
          className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700 shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Add Link</span>
          <span className="sm:hidden">Add</span>
        </button>
      </div>

      <p className="text-xs leading-5 text-slate-500">Choose whether buyers download each file or view it inside SelloraAI. For view-only links, also disable downloads with your file host (for example, Google Drive).</p>

      {links.length === 0 && (
        <p className="text-sm text-slate-400">
          No links added yet. Add documentation, demo, or support links for customers.
        </p>
      )}

      <div className="space-y-3">
        {links.map((link, index) => (
          <div
            key={index}
            className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-md border sm:border-0 p-3 sm:p-0"
          >
            <Input
              placeholder="Link Title (e.g. Documentation)"
              value={link.title}
              onChange={(e) => updateLink(index, "title", e.target.value)}
              className="sm:w-56"
            />
            <select
              aria-label={`Access mode for ${link.title || `link ${index + 1}`}`}
              value={link.accessMode ?? "view"}
              onChange={(event) => updateLink(index, "accessMode", event.target.value as "view" | "download")}
              className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 sm:w-48"
            >
              <option value="download">Allow download</option>
              <option value="view">View on website only</option>
            </select>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="relative">
                  <Link2 className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Paste a URL or upload a file"
                    value={link.url}
                    onChange={(e) => updateLink(index, "url", e.target.value)}
                    className="pl-9"
                  />
                </div>
                <label className={`inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 ${uploadingIndex !== null ? "pointer-events-none opacity-60" : ""}`}>
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingIndex === index ? "Uploading…" : "Upload file (max 25 MB)"}
                  <input
                    type="file"
                    accept=".pdf,.zip,.7z,.rar,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv,.json,.html,.css,.js,.ts"
                    className="sr-only"
                    disabled={uploadingIndex !== null}
                    onChange={(event) => {
                      void uploadFile(index, event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </label>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeLink(index)}
                className="text-slate-400 hover:text-red-500 shrink-0"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
