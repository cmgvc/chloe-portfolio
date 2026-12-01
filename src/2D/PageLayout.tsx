import { PropsWithChildren, ReactNode, type Ref } from "react";

interface PageLayoutProps {
  icon: ReactNode;
  label: string;
  title: string;
  divId: string;
  maxW?: string;
  i?: number;
  pin?: {
    sectionRef: Ref<HTMLDivElement>;
    frameRef: Ref<HTMLDivElement>;
  };
  after?: ReactNode;
}

export default function PageLayout({
  label,
  title,
  divId,
  children,
  maxW = "max-w-none",
  pin,
  after,
}: PropsWithChildren<PageLayoutProps>) {
  const body = (
    <>
      <header id={`${divId}-header`} className="text-left">
        <span className="text-[11px] tracking-[0.32em] uppercase text-clay">
          {label}
        </span>
        <h1 className="font-display font-medium text-5xl lg:text-6xl mt-3 text-ink leading-[0.95]">
          {title}
        </h1>
      </header>

      <article className={`${pin ? "mt-6" : "mt-10"} flex flex-col items-start w-full ${maxW}`}>
        {children}
      </article>
    </>
  );

  if (pin) {
    return (
      <section id={divId} className="border-t border-line">
        <div ref={pin.sectionRef}>
          <div className="sticky top-16 h-[calc(100dvh-4rem)] overflow-hidden">
            <div
              ref={pin.frameRef}
              className="max-w-6xl mx-auto px-6 sm:px-10 lg:pl-24 lg:pr-16 pt-8 pb-6"
            >
              {body}
            </div>
          </div>
        </div>
        {after}
      </section>
    );
  }

  return (
    <section id={divId} className="border-t border-line">
      <div className="max-w-6xl mx-auto px-6 sm:px-10 lg:pl-24 lg:pr-16 py-20 lg:py-28">
        {body}
      </div>
    </section>
  );
}
