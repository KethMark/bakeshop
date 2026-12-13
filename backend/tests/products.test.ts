// The admin product form's allergen and diet tag fields
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  createProductSchema,
  updateProductSchema,
} from "../src/validators/product.validator.js";

const edit = {
  name: "Ube Pandan Chiffon",
  category: "Cakes",
  price: "680.00",
  description: "Light chiffon with ube and pandan",
};

describe("product tags", () => {
  test("are saved as JSON text without repeats", () => {
    const result = updateProductSchema.parse({
      ...edit,
      allergens: '["Milk","Eggs","Milk"]',
      dietTags: '["Less sugar"]',
    });

    assert.equal(result.allergens, '["Milk","Eggs"]');
    assert.equal(result.dietTags, '["Less sugar"]');
  });

  test("keep allergens not filled in apart from none of them", () => {
    assert.equal(updateProductSchema.parse({ ...edit, allergens: "null" }).allergens, null);
    assert.equal(updateProductSchema.parse({ ...edit, allergens: "[]" }).allergens, "[]");
  });

  test("are optional, and left alone when not sent", () => {
    const result = updateProductSchema.parse(edit);

    assert.equal("allergens" in result, false);
    assert.equal("dietTags" in result, false);
  });

  test("only take names from the list", () => {
    for (const fields of [
      { allergens: '["Nuts"]' },
      { dietTags: '["Keto"]' },
      { dietTags: "null" },
      { allergens: "Milk" },
    ]) {
      assert.equal(
        createProductSchema.safeParse({
          ...edit,
          sold: "0",
          stock: "5",
          parStock: "20",
          ...fields,
        }).success,
        false,
        JSON.stringify(fields),
      );
    }
  });
});
