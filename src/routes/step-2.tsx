import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import OnboardingHeader from "@/components/OnboardingHeader";
import { Button } from "@/components/ui/button";
import { GBP_SETUP_STORAGE_KEY, gbpSetupLink, isConnectLink } from "@/lib/gbp-handoff";
import { OS_LOGIN_STORAGE_KEY, osLoginLink } from "@/lib/os-login-handoff";

export const Route = createFileRoute("/step-2")({
  head: () => ({
    meta: [
      { title: "You're In | Lead Genisys Onboarding" },
      {
        name: "description",
        content: "Welcome to Lead Genisys. Here's what happens next: your system build, launch call, and first leads.",
      },
      { property: "og:title", content: "You're In | Lead Genisys Onboarding" },
      {
        property: "og:description",
        content: "Welcome to Lead Genisys. Here's what happens next: your system build, launch call, and first leads.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Step2,
});

const checklist = [
  {
    title: "We're building your system",
    body: "Our team is already working with the details and files you sent.",
  },
  {
    title: "Launch call in 5 days",
    body: "We'll meet in five days to walk you through your new marketing system.",
  },
  {
    title: "Lead generation",
    body: "Expect leads to start coming in from us after a few weeks.",
  },
];

/** A link Submit kept for this page, checked again. Read after load: the server never sees it. */
function useKeptLink(key: string, check: (value: unknown) => string | null) {
  const [link, setLink] = useState<string | null>(null);
  useEffect(() => {
    try {
      setLink(check(sessionStorage.getItem(key)));
    } catch {
      /* optional storage */
    }
  }, [key, check]);
  return link;
}

function Step2() {
  // Their link to choose a Genisys OS password, when they're a new client.
  const loginLink = useKeptLink(OS_LOGIN_STORAGE_KEY, osLoginLink);
  // Their Google Business Profile setup page, when the form said they don't have one.
  const gbpLink = useKeptLink(GBP_SETUP_STORAGE_KEY, gbpSetupLink);
  const connect = !!gbpLink && isConnectLink(gbpLink);
  return (
    <div className="flex min-h-screen flex-col gradient-hero">
      <OnboardingHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12">
        <div className="space-y-3 text-center">
          <h1 className="text-3xl font-medium tracking-tight text-ink md:text-4xl">You're in</h1>
          <p className="mx-auto max-w-2xl text-lg font-normal text-muted-foreground">
            Welcome to Lead Genisys.
          </p>
        </div>

        {loginLink ? (
          <section className="mx-auto mt-10 max-w-xl rounded-xl border bg-card p-6 text-left">
            <h2 className="text-lg font-medium text-ink">First: set up your Genisys OS login</h2>
            <p className="mt-2 text-sm font-normal text-muted-foreground">
              Genisys OS is where your leads, texts and calendar will be. Choose a password and you're in. We're
              sending you this link by text and email too, so you can do it later.
            </p>
            <Button asChild variant="brand" size="lg" className="mt-5 w-full sm:w-auto">
              <a href={loginLink} target="_blank" rel="noopener noreferrer">
                Choose my password
                <ArrowRight />
              </a>
            </Button>
          </section>
        ) : null}

        {gbpLink ? (
          <section className={`mx-auto ${loginLink ? "mt-4" : "mt-10"} max-w-xl rounded-xl border bg-card p-6 text-left`}>
            <h2 className="text-lg font-medium text-ink">
              {connect ? "Next: connect your Google profile" : "Next: get your business on Google"}
            </h2>
            <p className="mt-2 text-sm font-normal text-muted-foreground">
              {connect
                ? "Sign in with Google once and we'll keep your Business Profile up to date: your website, services, towns, job photos and a weekly update."
                : "You told us you don't have a Google Business Profile yet. It's how customers find you on Google Maps. We've made you a step-by-step page with your details from this form, ready to copy in."}
            </p>
            <Button asChild variant="brand" size="lg" className="mt-5 w-full sm:w-auto">
              <a href={gbpLink} target="_blank" rel="noopener noreferrer">
                {connect ? "Connect Google" : "Set up my Google profile"}
                <ArrowRight />
              </a>
            </Button>
          </section>
        ) : null}

        <ol className="mx-auto mt-10 max-w-xl divide-y border-y text-left">
          {checklist.map((item, i) => (
            <li key={item.title} className="flex gap-4 py-5">
              <span className="text-base text-primary">{i + 1}.</span>
              <div>
                <h2 className="text-base font-medium text-ink">{item.title}</h2>
                <p className="mt-1 text-sm font-normal text-muted-foreground">{item.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
