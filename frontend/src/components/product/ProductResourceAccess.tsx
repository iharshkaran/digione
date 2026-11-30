import { useState } from "react";
import { Download, Eye, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ProductLinkItem } from "./Types";
import ProductResourceViewer from "./ProductResourceViewer";

interface ProductResourceAccessProps {
  link: ProductLinkItem;
  onDownload?: (url: string) => void;
  compact?: boolean;
}

export default function ProductResourceAccess({ link, onDownload, compact = false }: ProductResourceAccessProps) {
  const [viewerOpen, setViewerOpen] = useState(false);
  const isViewOnly = (link.accessMode ?? "view") === "view";
  const className = compact ? "shrink-0" : "shrink-0 gap-2";

  return (
    <>
      {isViewOnly ? (
        <Button size={compact ? "sm" : "default"} onClick={() => setViewerOpen(true)} className={className}>
          <Eye className="h-4 w-4" /> View on website
        </Button>
      ) : onDownload ? (
        <Button size={compact ? "sm" : "default"} onClick={() => onDownload(link.url)} className={className}>
          <Download className="h-4 w-4" /> Download
        </Button>
      ) : (
        <a href={link.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2.5 text-sm font-medium text-indigo-700 hover:bg-indigo-100">
          <span>Open download</span><ExternalLink className="h-4 w-4" />
        </a>
      )}
      <ProductResourceViewer link={link} open={viewerOpen} onOpenChange={setViewerOpen} />
    </>
  );
}
