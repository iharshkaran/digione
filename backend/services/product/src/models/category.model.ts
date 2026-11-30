import mongoose, { Schema, type Document } from "mongoose";

export interface ICategory extends Document {
  slug: string;
  name: string;
  description: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 60 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: "", trim: true, maxlength: 300 },
    icon: { type: String, default: "grid", trim: true, maxlength: 40 },
    sortOrder: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

categorySchema.index({ isActive: 1, sortOrder: 1, name: 1 });

export default mongoose.model<ICategory>("Category", categorySchema);

export const DEFAULT_CATEGORIES = [
  { slug: "ui-kits", name: "UI Kits", description: "Figma and Sketch systems, screens and components.", icon: "layout", sortOrder: 1 },
  { slug: "code-templates", name: "Code Templates", description: "Starters, dashboards and boilerplates that ship.", icon: "code", sortOrder: 2 },
  { slug: "icons", name: "Icon Sets", description: "Pixel-tuned glyphs in SVG, PNG and icon fonts.", icon: "shapes", sortOrder: 3 },
  { slug: "illustrations", name: "Illustrations", description: "Scenes, characters and 3D renders for product work.", icon: "palette", sortOrder: 4 },
  { slug: "fonts", name: "Fonts", description: "Display and text families with web licences.", icon: "type", sortOrder: 5 },
  { slug: "ebooks", name: "E-books & Guides", description: "Playbooks and handbooks from working practitioners.", icon: "book", sortOrder: 6 },
  { slug: "notion-templates", name: "Notion Templates", description: "Workspaces, planners and trackers.", icon: "notebook", sortOrder: 7 },
  { slug: "presets", name: "Photo Presets", description: "Lightroom presets and LUTs for consistent grading.", icon: "aperture", sortOrder: 8 },
  { slug: "audio", name: "Audio & SFX", description: "Interface sounds, loops and sample packs.", icon: "audio", sortOrder: 9 },
] as const;
