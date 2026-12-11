import JsonLd from "./JsonLd";

type FaqItem = { question: string; answer: string };

export default function PublicFaq({ items }: { items: readonly FaqItem[] }) {
  return <section id="faqs" className="public-faq" aria-labelledby="public-faq-title">
    <JsonLd data={{
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: items.map(({ question, answer }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    }} />
    <p className="eyebrow">FAQs</p>
    <h2 id="public-faq-title">Before you <em>cross the bridge.</em></h2>
    <div className="public-faq-items">
      {items.map(({ question, answer }) => <details key={question} name="public-faq">
        <summary>{question}</summary>
        <p>{answer}</p>
      </details>)}
    </div>
  </section>;
}
