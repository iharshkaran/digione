import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import type { RootState } from "@/redux/store";

export default function CreatorsPage() {
  const creators = useSelector((state: RootState) => state.publicPartners.partners.filter((creator) => creator.isActive));
  const navigate = useNavigate();
  return <main className="min-h-screen bg-slate-50 px-4 py-12"><div className="mx-auto max-w-6xl">
    <Button variant="ghost" onClick={() => navigate("/")}>← Home</Button>
    <h1 className="mt-5 text-3xl font-semibold">Creators</h1><p className="mt-2 text-slate-500">Browse independent creators and their digital products.</p>
    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{creators.map((creator) => creator.partnerProfile?.slug && <button key={creator._id} onClick={() => navigate(`/creators/${creator.partnerProfile?.slug}`)} className="rounded-xl border bg-white p-6 text-left shadow-sm transition hover:shadow-md"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-100 text-lg font-semibold text-indigo-700">{creator.name.slice(0,1).toUpperCase()}</div><h2 className="mt-4 font-semibold">{creator.name}</h2><p className="mt-1 line-clamp-2 text-sm text-slate-500">{creator.partnerProfile?.bio || "Digital product creator"}</p><p className="mt-4 text-sm font-medium text-indigo-600">View profile →</p></button>)}</div>
    {creators.length === 0 && <p className="mt-10 rounded-xl border border-dashed bg-white p-10 text-center text-slate-500">No creators to show yet.</p>}
  </div></main>;
}
