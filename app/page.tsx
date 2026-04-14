import PromptHero from "@/components/PromptHero";

export default function Home() {
  return (
    <main className="vibeee-gradient relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-16">
      <div className="mb-10 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900/60 px-3 py-1 text-xs text-ink-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Prompt → live app, end to end
        </div>
        <h1 className="bg-gradient-to-br from-white via-indigo-200 to-fuchsia-300 bg-clip-text text-5xl font-bold tracking-tight text-transparent sm:text-6xl">
          Vibeee
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-base text-ink-300">
          Describe an app. An AI agent writes the code inside a real sandbox and
          streams a live preview back to you — with a full file tree and
          follow-up chat for iterations.
        </p>
      </div>

      <PromptHero />

      <footer className="mt-16 text-xs text-ink-500">
        Runs on Claude · Anthropic SDK · E2B sandboxes · Next.js 15
      </footer>
    </main>
  );
}
