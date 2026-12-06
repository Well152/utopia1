import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      { title: "Política de Privacidade — Utopia" },
      { name: "description", content: "Como o Utopia usa e protege os dados dos membros da guilda." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-6 py-14">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">Política de Privacidade e Termos</h1>
            <p className="text-sm text-muted-foreground">Utopia — painel da guilda de MIR4</p>
          </div>
        </div>

        <div className="space-y-6 text-[15px] leading-relaxed text-muted-foreground">
          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">Quais dados coletamos</h2>
            <p>
              Ao criar uma conta ou entrar com Google ou Discord, recebemos apenas seu e-mail, nome e foto de perfil.
              Também guardamos o nick do jogo e as marcações de boss que você faz no painel.
            </p>
          </section>
          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">Como usamos</h2>
            <p>
              Os dados servem só para identificar você na guilda, mostrar ranking, membros e estatísticas, e enviar
              e-mails de recuperação de senha quando você pedir. Não vendemos nem compartilhamos dados com terceiros.
            </p>
          </section>
          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">Onde ficam</h2>
            <p>
              Os dados ficam armazenados no Supabase, com acesso protegido por regras de segurança. Senhas são
              guardadas de forma criptografada e ninguém da administração consegue vê-las.
            </p>
          </section>
          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">Excluir sua conta</h2>
            <p>
              Para apagar sua conta e seus dados, fale com um administrador da guilda ou envie um e-mail para{" "}
              <a className="text-primary underline" href="mailto:wellingtonpererinha17@gmail.com">
                wellingtonpererinha17@gmail.com
              </a>
              .
            </p>
          </section>
          <section>
            <h2 className="mb-2 text-lg font-semibold text-foreground">Termos de uso</h2>
            <p>
              O Utopia é um site da comunidade, sem fins lucrativos e sem ligação oficial com a Wemade ou o MIR4. Use
              com respeito aos outros membros; contas que abusarem do sistema podem ser removidas.
            </p>
          </section>
        </div>

        <Link to="/auth" className="mt-10 inline-block text-sm font-medium text-primary hover:underline">
          ← Voltar para o login
        </Link>
      </div>
    </main>
  );
}
