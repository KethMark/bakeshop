import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { paymentMethods } from "@/lib/payment-methods";

type CheckoutPaymentProps = {
  value: string;
  invalid: boolean;
  // Too many pieces for cash on delivery
  codDisabled: boolean;
  onMethodChange: (value: string) => void;
};

export function CheckoutPayment({
  value,
  invalid,
  codDisabled,
  onMethodChange,
}: CheckoutPaymentProps) {
  const methods = paymentMethods.map((method) =>
    method.value === "cod" ? { ...method, disabled: codDisabled } : method,
  );

  return (
    <section>
      <h3 id="payment-methods-heading" className="mb-3 text-sm font-semibold">
        Payment details
      </h3>

      <RadioGroup
        name="paymentMethod"
        value={value}
        onValueChange={onMethodChange}
        aria-labelledby="payment-methods-heading"
        aria-invalid={invalid}
        required
      >
        {methods.map((method) => (
          <FieldLabel
            key={method.value}
            htmlFor={`payment-${method.value}`}
            className={invalid ? "border-destructive!" : undefined}
          >
            <Field
              orientation="horizontal"
              data-disabled={method.disabled || undefined}
            >
              <method.icon
                className="mt-px size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <FieldContent>
                <FieldTitle className="text-sm">{method.label}</FieldTitle>
                <FieldDescription className="text-xs">
                  {method.description}
                </FieldDescription>
              </FieldContent>

              <RadioGroupItem
                id={`payment-${method.value}`}
                value={method.value}
                disabled={method.disabled}
              />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </section>
  );
}
