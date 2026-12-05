"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { changeFavourite, getCatalogueModels, getFavourites, modelKey, saveFavourites, type CatalogueModel } from "@/lib/api-client";

export default function FavouritesPage() {
  const { user } = useAuth();
  const [models, setModels] = useState<CatalogueModel[]>([]);
  const [saved, setSaved] = useState<CatalogueModel[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setSaved(getFavourites(user?.id));
    getCatalogueModels().then(items => { if (active) setModels(items); }).catch(() => { if (active) setError("Catalogue unavailable"); });
    return () => {active = false;};
  }, [user]);
  const rows = query.trim() ? models.filter(m => [m.display_name,m.model_id,m.provider_slug].join(" ").toLowerCase().includes(query.toLowerCase())).slice(0,100)
    : saved.map(f => models.find(m => modelKey(m) === modelKey(f)) ?? {...f,available:false});
  return <section className="p-8 space-y-4"><h1 className="text-2xl font-bold">Favourite models</h1>
    <input className="glass p-3 rounded-xl w-full" aria-label="Find a model to favourite" placeholder="Find a model or provider to add…" value={query} onChange={e => setQuery(e.target.value)}/>
    {error && <p>{error}</p>}{!rows.length && <p>{query ? "No matches" : "Search for a model to add your first favourite."}</p>}
    {rows.map(m => {const key = modelKey(m);const selected = saved.some(f => modelKey(f) === key);
      return <div key={key} className="glass p-4 rounded-xl flex justify-between items-center"><div>{m.display_name}<p className="text-xs">{m.provider_slug} · {m.available ? "Available" : "Unavailable"}</p></div>
        <button aria-pressed={selected} onClick={async () => {const next = selected ? saved.filter(f => modelKey(f)!==key) : [...saved,m]; try {if(user) setSaved(await changeFavourite(m,!selected,user.id)); else {await saveFavourites(next);setSaved(next);}} catch {setError("Could not save favourites");}}}>{selected ? "★ Remove" : "☆ Add"}</button></div>;
    })}</section>;
}
