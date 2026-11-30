import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import api from "@/utils/axios";
import type { ProductLinkItem } from "./Types";

function getPreviewUrl(value: string) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return "";

    // ImageKit's attachment query forces a download. Remove it when the buyer
    // selected the in-site viewer so PDFs can render inline in the iframe.
    if (url.hostname.endsWith("imagekit.io")) {
      url.searchParams.delete("ik-attachment");
      url.searchParams.delete("ik-attachment-filename");
    }

    const driveFileId = url.hostname.endsWith("google.com")
      ? url.pathname.match(/\/file\/d\/([^/]+)/)?.[1] ?? url.searchParams.get("id")
      : null;
    if (url.hostname === "drive.google.com" && driveFileId) {
      return `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/preview`;
    }

    if (url.hostname === "docs.google.com") {
      const match = url.pathname.match(/^\/(document|spreadsheets|presentation)\/d\/([^/]+)/);
      if (match) return `https://docs.google.com/${match[1]}/d/${encodeURIComponent(match[2])}/preview`;
    }

    if (/\.pdf$/i.test(url.pathname) && !url.hash) url.hash = "toolbar=0";
    return url.toString();
  } catch {
    return "";
  }
}

interface ProductResourceViewerProps {
  link: ProductLinkItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ProductResourceViewer({ link, open, onOpenChange }: ProductResourceViewerProps) {
  const previewUrl = link ? getPreviewUrl(link.url) : "";
  const isImageKitFile = link ? (() => {
    try {
      const url = new URL(link.url);
      return url.hostname === "imagekit.io" || url.hostname.endsWith(".imagekit.io");
    } catch {
      return false;
    }
  })() : false;
  const [inlinePdfUrl, setInlinePdfUrl] = useState("");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const isNonPreviewableFile = link
    ? /\.(zip|7z|rar|doc|docx|xls|xlsx|ppt|pptx)(?:$|[?#])/i.test(`${link.url} ${link.title}`)
    : false;

  useEffect(() => {
    if (!open || !link || !isImageKitFile) {
      setInlinePdfUrl("");
      setPdfError("");
      setPdfLoading(false);
      return;
    }

    let disposed = false;
    let objectUrl = "";
    setInlinePdfUrl("");
    setPdfError("");
    setPdfLoading(true);
    api.get("/api/product/view-file", {
      params: { url: link.url },
      responseType: "blob",
    }).then(async ({ data }) => {
      if (disposed) return;
      const pdfHeader = await data.slice(0, 5).text();
      if (disposed) return;
      if (pdfHeader !== "%PDF-") {
        throw new Error("The file returned by storage is not a PDF.");
      }
      objectUrl = URL.createObjectURL(new Blob([data], { type: "application/pdf" }));
      setInlinePdfUrl(objectUrl);
    }).catch(async (error) => {
      if (disposed) return;
      const responseData = error?.response?.data;
      let message = "We couldn’t load this PDF. Please try again or contact the seller.";
      if (responseData instanceof Blob) {
        try {
          const payload = JSON.parse(await responseData.text());
          if (typeof payload.message === "string") message = payload.message;
        } catch {
          // Keep the readable fallback when the server response is not JSON.
        }
      } else if (typeof responseData?.message === "string") {
        message = responseData.message;
      } else if (error instanceof Error && error.message.includes("not a PDF")) {
        message = error.message;
      }
      setPdfError(message);
    }).finally(() => {
      if (!disposed) setPdfLoading(false);
    });

    return () => {
      disposed = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, link?.url, isImageKitFile]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[88vh] max-w-5xl flex-col gap-3 p-4 sm:p-6">
        <DialogHeader className="pr-8">
          <DialogTitle>{link?.title || "Product resource"}</DialogTitle>
          <DialogDescription>Viewing this resource on SelloraAI.</DialogDescription>
        </DialogHeader>
        {isNonPreviewableFile ? (
          <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white p-6 text-center">
            <div className="max-w-md space-y-2">
              <p className="font-medium text-slate-800">This file type can&apos;t be previewed in a browser.</p>
              <p className="text-sm text-slate-500">For website viewing, upload a PDF. For this file, the seller should enable downloads.</p>
            </div>
          </div>
        ) : isImageKitFile && (pdfLoading || pdfError) ? (
          <div className="flex min-h-0 flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
            {pdfLoading ? "Loading PDF…" : pdfError}
          </div>
        ) : previewUrl ? (
          <iframe
            title={link?.title || "Product resource viewer"}
            src={isImageKitFile ? inlinePdfUrl : previewUrl}
            className="min-h-0 w-full flex-1 rounded-lg border border-slate-200 bg-white"
            referrerPolicy="no-referrer"
            allow="fullscreen"
          />
        ) : (
          <p className="rounded-lg bg-slate-50 p-5 text-sm text-slate-600">This resource link is invalid. Please contact the seller.</p>
        )}
        <p className="text-xs leading-5 text-slate-500">Website viewing hides SelloraAI&apos;s download button. The seller must also disable downloads at the file host to restrict downloads there.</p>
      </DialogContent>
    </Dialog>
  );
}
