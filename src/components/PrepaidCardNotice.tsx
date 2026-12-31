import { CreditCard, ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";

/** In place of the form while their free trial is on a prepaid card. The Hub decides (checkout-validation.ts, PrepaidCardError). */
export default function PrepaidCardNotice({ manageUrl, checking, message, onCheckAgain }: { manageUrl: string; checking: boolean; message: string; onCheckAgain: () => void }) {
  return (
    <section className="mt-8 rounded-xl border bg-card p-6 sm:p-8" aria-labelledby="prepaid-card-heading">
      <CreditCard className="size-6 text-muted-foreground" aria-hidden />
      <h1 id="prepaid-card-heading" className="mt-3 text-2xl font-medium tracking-tight text-ink">Please use a different card</h1>
      <p className="mt-2 max-w-xl text-muted-foreground">
        The card you signed up with is prepaid, and we can&rsquo;t start a free trial on a prepaid card. You&rsquo;re already signed up, so there&rsquo;s no need to do that again. Just switch to a regular credit or debit card.
      </p>
      <ol className="mt-5 max-w-xl list-decimal space-y-2 pl-5 text-foreground">
        <li>Open your billing page on Whop and sign in with the email you signed up with.</li>
        <li>Add a regular credit or debit card and set it for your Lead Genisys membership.</li>
        <li>Come back to this page and press &ldquo;I&rsquo;ve changed my card&rdquo;.</li>
      </ol>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button asChild variant="brand" size="lg">
          <a href={manageUrl} target="_blank" rel="noopener noreferrer">Change my card on Whop<ExternalLink aria-hidden /></a>
        </Button>
        <Button type="button" variant="outline" size="lg" disabled={checking} onClick={onCheckAgain}>{checking ? "Checking\u2026" : "I\u2019ve changed my card"}</Button>
      </div>
      <p className="mt-4 text-sm text-foreground" role="status" aria-live="polite">{message}</p>
      <Button asChild variant="link" className="px-0"><a href="mailto:alex@leadgenisys.com">Need help? Contact Lead Genisys</a></Button>
    </section>
  );
}
