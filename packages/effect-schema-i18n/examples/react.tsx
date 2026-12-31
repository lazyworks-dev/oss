import {
  decodeDescriptors,
  type Descriptor,
  type Message,
} from "@lazyworks-dev/effect-schema-i18n";
import { ar } from "@lazyworks-dev/effect-schema-i18n/locales/ar";
import { ptBR } from "@lazyworks-dev/effect-schema-i18n/locales/pt-BR";
import { useLocalizedSchema } from "@lazyworks-dev/effect-schema-i18n/react";
import { useForm } from "@tanstack/react-form";
import * as S from "effect/Schema";
import { useEffect, useRef } from "react";

const languages = {
  en: {
    catalog: "en",
    code: "Code",
    save: "Save",
    retry: "We couldn't check your order. Try again.",
  },
  es: {
    catalog: "es",
    code: "Código",
    save: "Guardar",
    retry: "No pudimos verificar tu pedido. Inténtalo de nuevo.",
  },
  "pt-BR": {
    catalog: ptBR,
    code: "Código",
    save: "Salvar",
    retry: "Não foi possível verificar seu pedido. Tente novamente.",
  },
  ar: { catalog: ar, code: "الرمز", save: "حفظ", retry: "تعذّر التحقق من طلبك. حاول مرة أخرى." },
} as const;

const unavailable: readonly Descriptor[] = [
  { path: [], message: { key: "custom", id: "order.unavailable" } },
];
const options = {
  translate: (message: Message, locale: keyof typeof languages) =>
    message.key === "custom" && message.id === "order.unavailable"
      ? languages[locale].retry
      : undefined,
};

const order = S.Struct({ items: S.Array(S.Struct({ code: S.String.check(S.isMaxLength(4)) })) });
const defaultValues: typeof order.Encoded = { items: [{ code: "" }] };

export function OrderForm({
  locale,
  checkOrder,
  save,
}: {
  locale: keyof typeof languages;
  checkOrder: (order: typeof defaultValues) => Promise<unknown>;
  save: (value: typeof order.Type) => void;
}) {
  const language = languages[locale];
  const validator = useLocalizedSchema(order, language.catalog, options);
  const activeValidator = useRef(validator);
  const server = useRef<readonly Descriptor[]>([]);

  const form = useForm({
    defaultValues,
    validators: {
      onChange: validator,
      onSubmitAsync: async ({ value, signal }) => {
        let errors: readonly Descriptor[];

        try {
          const response = decodeDescriptors(await checkOrder(value));
          errors = response._tag === "Some" ? response.value : unavailable;
        } catch {
          // Do not expose transport failure details or proceed with a write.
          errors = unavailable;
        }

        if (signal.aborted) return;

        server.current = errors;

        return activeValidator.current.toFormErrors(errors);
      },
    },
    onSubmit: ({ value }) => save(S.decodeUnknownSync(order)(value)),
  });

  useEffect(() => {
    activeValidator.current = validator;

    if (server.current.length) {
      form.setErrorMap({ onSubmit: validator.toFormErrors(server.current) });
    } else if (form.state.isTouched) {
      void form.validate("change");
    }
  }, [validator, form]);

  return (
    <form
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(pending) => (
          <fieldset disabled={pending}>
            <form.Field name="items[0].code">
              {(field) => {
                const messages = field.state.meta.errors.map((issue) =>
                  typeof issue === "string" ? issue : issue?.message,
                );

                return (
                  <>
                    <label htmlFor="code">{language.code}</label>
                    <input
                      id="code"
                      dir="auto"
                      value={field.state.value}
                      aria-invalid={messages.length > 0}
                      aria-describedby="errors"
                      onChange={(event) => {
                        server.current = [];
                        field.handleChange(event.target.value);
                      }}
                    />
                    <div role="alert" id="errors">
                      {messages.join(" ")}
                    </div>
                  </>
                );
              }}
            </form.Field>
            <form.Subscribe selector={(state) => state.errorMap.onSubmit}>
              {(errors) => (
                <div role="alert">{Array.isArray(errors) ? errors.join(" ") : null}</div>
              )}
            </form.Subscribe>
            <button type="submit">{language.save}</button>
          </fieldset>
        )}
      </form.Subscribe>
    </form>
  );
}
