import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getMir4LocalHistory,
  crawlMir4Server,
  listMir4Servers,
  type Mir4ServerOption,
} from "@/lib/mir4-crawl.functions";
import { useRoles } from "@/hooks/use-roles";
import { Database, Loader2, RefreshCw, Tag, Users2, Server, ArrowRight } from "lucide-react";
import { toast } from "sonner";

type History = {
  names: string[];
  links: Array<{
    oldName: string;
    newName: string;
    server: string | null;
    clan: string | null;
    confidence: number;
    detectedAt: string;
  }>;
  clans: string[];
  servers: string[];
  serverHistory: Array<{
    server: string;
    region: string | null;
    nicks: string[];
    clans: string[];
    power: number;
    firstSeen: string;
    lastSeen: string;
    observations: number;
  }>;
  observations: number;
};

/** Histórico próprio (base do site) — mesma lógica que o Mirkit usa no plano pago. */
export default function Mir4LocalHistory({ nick }: { nick: string }) {
  const loadHistory = useServerFn(getMir4LocalHistory);
  const loadServers = useServerFn(listMir4Servers);
  const runCrawl = useServerFn(crawlMir4Server);
  const { meIsAdmin } = useRoles();

  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(false);
  const [servers, setServers] = useState<Mir4ServerOption[]>([]);
  const [selected, setSelected] = useState("");
  const [crawling, setCrawling] = useState(false);

  const refresh = useCallback(async () => {
    if (!nick) return;
    setLoading(true);
    try {
      const res = await loadHistory({ data: { nick } });
      setHistory(res.history as History);
    } catch {
      setHistory(null);
    } finally {
      setLoading(false);
    }
  }, [nick, loadHistory]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!meIsAdmin || servers.length) return;
    void loadServers()
      .then((res) => setServers(res.servers))
      .catch(() => setServers([]));
  }, [meIsAdmin, servers.length, loadServers]);

  async function crawl() {
    const server = servers.find((s) => s.serverName === selected);
    if (!server) {
      toast.error("Escolha um servidor");
      return;
    }
    setCrawling(true);
    try {
      const res = await runCrawl({
        data: { region: server.category, server: server.serverName, pages: 3 },
      });
      toast.success(
        `${server.serverName}: ${res.result.players} jogadores lidos, ${res.result.renames} troca(s) de nick detectada(s)`,
      );
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha na leitura");
    } finally {
      setCrawling(false);
    }
  }

  return (
    <section className="panel mt-5 p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Database className="h-4 w-4 text-primary" /> Histórico próprio do site
        </h2>
        <button
          type="button"
          onClick={() => void refresh()}
          className="btn-ghost text-xs"
          disabled={loading}
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Atualizar
        </button>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">
        Guardamos uma foto do ranking dos servidores e comparamos com a leitura anterior. Quando um
        nick desaparece e outro aparece com a mesma classe, clã e poder, registramos a troca de nome
        — o mesmo método do histórico pago de outros sites, só que na nossa base.
      </p>

      {history && (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Tag className="h-3.5 w-3.5 text-primary" /> Nicks ligados a esta conta
            </div>
            <div className="flex flex-wrap gap-1.5">
              {history.names.map((name) => (
                <span
                  key={name}
                  className="rounded-md border border-border px-2 py-1 text-[11px] font-semibold"
                >
                  {name}
                </span>
              ))}
            </div>

            <div className="mb-2 mt-4 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Users2 className="h-3.5 w-3.5 text-primary" /> Clãs registrados por nós
            </div>
            <div className="flex flex-wrap gap-1.5">
              {history.clans.length === 0 && (
                <span className="text-xs text-muted-foreground">Nada registrado ainda.</span>
              )}
              {history.clans.map((clan) => (
                <span key={clan} className="rounded-md border border-border px-2 py-1 text-[11px]">
                  {clan}
                </span>
              ))}
            </div>

            <div className="mb-2 mt-4 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <Server className="h-3.5 w-3.5 text-primary" /> Servidores registrados por nós
            </div>
            <div className="flex flex-wrap gap-1.5">
              {history.servers.length === 0 && (
                <span className="text-xs text-muted-foreground">Nada registrado ainda.</span>
              )}
              {history.servers.map((server) => (
                <span key={server} className="rounded-md border border-border px-2 py-1 text-[11px]">
                  {server}
                </span>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold text-muted-foreground">
              Trocas de nick detectadas ({history.links.length})
            </div>
            {history.links.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Nenhuma troca detectada para este nick ainda. Quanto mais leituras do servidor,
                maior o histórico.
              </p>
            )}
            <ul className="space-y-2">
              {history.links.map((link) => (
                <li
                  key={`${link.oldName}-${link.newName}`}
                  className="rounded-md border border-border bg-secondary/30 px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2 font-semibold">
                    <span className="text-muted-foreground line-through">{link.oldName}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-primary" />
                    <span>{link.newName}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {link.server ?? "servidor —"} · {link.clan ?? "sem clã"} ·{" "}
                    {Math.round(link.confidence * 100)}% de certeza ·{" "}
                    {new Date(link.detectedAt).toLocaleDateString("pt-BR")}
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-muted-foreground">
              {history.observations} leitura(s) guardada(s) para estes nicks.
            </p>
          </div>
        </div>
      )}

      {history && (
        <div className="mt-5 border-t border-border pt-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <Server className="h-3.5 w-3.5 text-primary" /> Todos os servidores por onde a conta
            passou ({history.serverHistory.length})
          </div>
          {history.serverHistory.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhuma passagem registrada ainda. Faça uma leitura de servidor para começar o
              histórico.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="text-[11px] uppercase text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="py-2 pr-3">Servidor</th>
                    <th className="py-2 pr-3">Região</th>
                    <th className="py-2 pr-3">Nicks usados</th>
                    <th className="py-2 pr-3">Clãs</th>
                    <th className="py-2 pr-3">Poder</th>
                    <th className="py-2 pr-3">Primeira vez</th>
                    <th className="py-2">Última vez</th>
                  </tr>
                </thead>
                <tbody>
                  {history.serverHistory.map((row) => (
                    <tr key={row.server} className="border-b border-border/60">
                      <td className="py-2 pr-3 font-semibold">{row.server}</td>
                      <td className="py-2 pr-3 text-muted-foreground">{row.region ?? "—"}</td>
                      <td className="py-2 pr-3">{row.nicks.join(", ") || "—"}</td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {row.clans.join(", ") || "sem clã"}
                      </td>
                      <td className="py-2 pr-3">{row.power.toLocaleString("pt-BR")}</td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {new Date(row.firstSeen).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="py-2 text-muted-foreground">
                        {new Date(row.lastSeen).toLocaleDateString("pt-BR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}


      {meIsAdmin && (
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-4">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-muted-foreground">
              Ler ranking do servidor (admin)
            </label>
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="input-field h-9 min-w-56 text-xs"
            >
              <option value="">Escolha um servidor…</option>
              {servers.map((server) => (
                <option key={server.serverName} value={server.serverName}>
                  {server.category} — {server.serverName}
                </option>
              ))}
            </select>
          </div>
          <button type="button" onClick={() => void crawl()} className="btn-primary text-xs" disabled={crawling}>
            {crawling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
            Ler e comparar
          </button>
        </div>
      )}
    </section>
  );
}
