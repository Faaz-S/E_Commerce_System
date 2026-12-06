"use client";

import Link from "next/link";
import { MessageCircle, Send } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { answerQuestion } from "@/lib/help";
import { Breadcrumb, PageHeading } from "./ui";

const prompts = ["How do I check stock?", "My payment was declined", "Where is my order?", "How do I check out?"];

export function StoreHelp() {
  const [question, setQuestion] = useState("");
  const [emptyQuestion, setEmptyQuestion] = useState(false);
  const [turns, setTurns] = useState<{ question: string; answer: ReturnType<typeof answerQuestion> }[]>([]);
  const input = useRef<HTMLInputElement>(null);
  function ask(value: string) {
    const text = value.trim();
    if (!text) return;
    setEmptyQuestion(false);
    setTurns((previous) => [...previous.slice(-9), { question: text, answer: answerQuestion(text) }]);
    setQuestion("");
    input.current?.focus();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question.trim()) {
      setEmptyQuestion(true);
      input.current?.focus();
      return;
    }
    ask(question);
  }

  return <div className="wrap page form-page">
    <Breadcrumb items={[{ label: "Store help" }]} />
    <PageHeading title="Store help"><MessageCircle size={28} aria-hidden /></PageHeading>
    <section className="panel help-panel">
      <div className="help-transcript" role="log" aria-label="Store help conversation">
        <p className="help-reply">I can help you find products, check out, or find an order.</p>
        {turns.map((turn, index) => <div className="help-turn" key={index}>
          <p className="help-question"><span className="sr-only">You asked </span>{turn.question}</p>
          <div className="help-reply"><p>{turn.answer.text}</p>
            {turn.answer.link && <Link href={turn.answer.link.href} className="text-link">{turn.answer.link.label}</Link>}
          </div>
        </div>)}
      </div>
      <div className="actions" aria-label="Suggested questions">{prompts.map((prompt) =>
        <button type="button" className="chip" key={prompt} onClick={() => ask(prompt)}>{prompt}</button>)}</div>
      <form className="help-form" noValidate onSubmit={submit}>
        <label className="sr-only" htmlFor="help-question">Ask a store question</label>
        <input id="help-question" ref={input} value={question} onChange={(event) => { setQuestion(event.target.value); setEmptyQuestion(false); }} placeholder="Ask a store question" maxLength={180} required
          aria-invalid={emptyQuestion || undefined} aria-describedby={emptyQuestion ? "help-question-error" : undefined} />
        <button className="button primary"><Send size={16} aria-hidden /> Send</button>
        {emptyQuestion && <p className="field-error" id="help-question-error" role="alert">Enter a question before sending.</p>}
      </form>
    </section>
  </div>;
}

