import { describe, expect, test } from "vitest";
import { CryptoIdGenerator } from "../../../../src/shared/infrastructure/services/crypto.id-generator.ts";

const uuidV4Pattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("CryptoIdGenerator", () => {
  test("genera un UUID v4 válido", () => {
    const id = new CryptoIdGenerator().generate();

    expect(id).toMatch(uuidV4Pattern);
  });

  test("genera un id distinto en cada llamada", () => {
    const generator = new CryptoIdGenerator();

    expect(generator.generate()).not.toBe(generator.generate());
  });
});
