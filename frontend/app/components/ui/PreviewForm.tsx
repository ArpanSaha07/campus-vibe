import type { FormEventHandler, ReactNode, Ref } from "react";
import Page from "@/app/components/ui/Page";
import ScreenTitle from "@/app/components/ui/ScreenTitle";

/**
 * A long form beside a picture of what it makes. On desktop the picture and the
 * buttons follow along at the side; on a phone the picture comes first and the
 * buttons stay at the bottom, so list the page in `hidesPhoneHeader` and
 * `hidesTabBar`.
 *
 * The form has `noValidate`: the browser's own checks would stop submit from
 * firing, and the messages beside the fields would never show. (BUG-049)
 */
export default function PreviewForm({
  title,
  intro,
  backTo,
  onSubmit,
  formRef,
  preview,
  actions,
  children,
  after,
}: {
  title: string;
  intro?: string;
  backTo: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  formRef?: Ref<HTMLFormElement>;
  preview: ReactNode;
  /** The buttons, side by side on a phone and stacked on desktop. */
  actions: ReactNode;
  children: ReactNode;
  /** Under the fields, apart from them, such as Delete. */
  after?: ReactNode;
}) {
  return (
    <Page width="site" className="pt-0! pb-0! lg:pt-10! lg:pb-20!">
      <ScreenTitle backTo={backTo} close>
        {title}
      </ScreenTitle>
      {intro && <p className="text-haze-200 lg:mt-3 lg:text-lg">{intro}</p>}

      <form
        ref={formRef}
        onSubmit={onSubmit}
        noValidate
        className={`lg:mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-10 xl:grid-cols-[minmax(0,1fr)_440px] ${intro ? "mt-4" : ""}`}
      >
        <div className="lg:hidden">{preview}</div>

        <div className="flex min-w-0 flex-col gap-9 pt-7 pb-9 lg:gap-3.5 lg:p-0">
          <p className="-mb-6 text-sm text-haze-200 lg:mb-0 lg:text-base">
            <span className="text-neon-yellow">*</span> Required
          </p>
          {children}
          {after && <div className="lg:mt-10">{after}</div>}
        </div>

        <aside className="sticky top-6 hidden flex-col gap-3.5 lg:flex">
          <p className="font-semibold text-haze-200">How it will look</p>
          {preview}
          <div className="flex flex-col gap-2">{actions}</div>
        </aside>

        <div className="sticky bottom-0 z-30 -mx-4 flex flex-row-reverse gap-2 bg-night-950 px-4 pt-3.5 pb-[max(18px,env(safe-area-inset-bottom))] lg:hidden">
          {actions}
        </div>
      </form>
    </Page>
  );
}
