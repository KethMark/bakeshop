import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const paymentMethods = [
  {
    value: "gcash",
    label: "GCash",
    description: "Pay with your GCash wallet.",
  },
  {
    value: "cod",
    label: "Cash on delivery",
    description: "Pay cash when your order arrives.",
  },
  {
    value: "card",
    label: "Debit or credit card",
    description: "Pay online with your card.",
  },
];

type CheckoutPaymentProps = {
  value: string;
  invalid: boolean;
  onMethodChange: (value: string) => void;
};

export function CheckoutPayment({
  value,
  invalid,
  onMethodChange,
}: CheckoutPaymentProps) {
  return (
    <section className="border-y pt-4 pb-12">
      <h2 id="payment-methods-heading" className="mb-3 text-sm font-medium">
        Payment Methods
      </h2>

      <RadioGroup
        name="paymentMethod"
        value={value}
        onValueChange={onMethodChange}
        aria-labelledby="payment-methods-heading"
        aria-invalid={invalid}
        required
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {paymentMethods.map((method) => (
          <FieldLabel
            key={method.value}
            htmlFor={`payment-${method.value}`}
            className={invalid ? "border-destructive!" : undefined}
          >
            <Field orientation="horizontal" className="h-full">
              <FieldContent>
                <FieldTitle className="text-sm">{method.label}</FieldTitle>
                <FieldDescription className="text-xs">
                  {method.description}
                </FieldDescription>
              </FieldContent>

              <RadioGroupItem
                id={`payment-${method.value}`}
                value={method.value}
              />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </section>
  );
}