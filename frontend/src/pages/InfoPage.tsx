import { Link, useParams } from "react-router-dom";

const CONTENT: Record<string, { title: string; text: string }> = {
  about: { title: "About SelloraAI", text: "SelloraAI helps creators publish and sell digital products, and gives buyers a place to discover useful resources." },
  contact: { title: "Contact us", text: "For account or purchase help, contact the support email listed on the SelloraAI homepage." },
  help: { title: "Help center", text: "Need help with a purchase? Keep your order email and product details ready when contacting support." },
  terms: { title: "Terms of service", text: "Terms of service will be published here before public launch." },
  privacy: { title: "Privacy policy", text: "The privacy policy will be published here before public launch." },
  "refund-policy": { title: "Refund policy", text: "Refund eligibility and request instructions will be published here before public launch." },
};

export default function InfoPage({ page }: { page?: string }) {
  const params = useParams();
  const key = page ?? params.page ?? "help";
  const content = CONTENT[key] ?? CONTENT.help;
  return <main className="min-h-screen bg-slate-50 px-4 py-16"><article className="mx-auto max-w-3xl rounded-2xl border bg-white p-8 shadow-sm"><Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">← SelloraAI home</Link><h1 className="mt-6 text-3xl font-semibold">{content.title}</h1><p className="mt-4 leading-7 text-slate-600">{content.text}</p></article></main>;
}
