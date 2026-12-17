import axios from "axios";
import { expect, jest } from "@jest/globals";
import nock from "nock";
import ApiClientBase, { ApiClientOptions } from "./ApiClientBase.js";
import { ExperimentalHandler } from "./experimental.js";

const baseURL = "http://experimental.example.com";

class TestClient extends ApiClientBase {
  public active = this.requestFunctionFactory({
    path: "/active",
    method: "GET",
    operationId: "active",
  });

  public experimental = this.requestFunctionFactory({
    path: "/experimental",
    method: "POST",
    operationId: "experimental-op",
    experimental: true,
  });

  public experimentalOnce = this.requestFunctionFactory({
    path: "/experimental-once",
    method: "GET",
    operationId: "experimental-once",
    experimental: true,
  });
}

const createClient = (options?: ApiClientOptions) =>
  new TestClient(axios.create({ baseURL }), options);

let emitWarning: jest.SpiedFunction<typeof process.emitWarning>;

beforeEach(() => {
  emitWarning = jest
    .spyOn(process, "emitWarning")
    .mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
  nock.cleanAll();
});

describe("onExperimental", () => {
  test("is called for experimental operations", async () => {
    nock(baseURL).post("/experimental").reply(200, {});
    const onExperimental = jest.fn<ExperimentalHandler>();

    await createClient({ onExperimental }).experimental();

    expect(onExperimental).toHaveBeenCalledWith({
      operationId: "experimental-op",
      method: "POST",
      path: "/experimental",
    });
  });

  test("is not called for other operations", async () => {
    nock(baseURL).get("/active").reply(200, {});
    const onExperimental = jest.fn<ExperimentalHandler>();

    await createClient({ onExperimental }).active();

    expect(onExperimental).not.toHaveBeenCalled();
  });

  test("is called on every call", async () => {
    nock(baseURL).post("/experimental").times(2).reply(200, {});
    const onExperimental = jest.fn<ExperimentalHandler>();
    const client = createClient({ onExperimental });

    await client.experimental();
    await client.experimental();

    expect(onExperimental).toHaveBeenCalledTimes(2);
  });

  test("never fails the request when the handler throws or rejects", async () => {
    nock(baseURL).post("/experimental").times(2).reply(200, {});

    await expect(
      createClient({
        onExperimental: () => {
          throw new Error("boom");
        },
      }).experimental(),
    ).resolves.toMatchObject({ status: 200 });
    await expect(
      createClient({
        onExperimental: () => Promise.reject(new Error("boom")),
      }).experimental(),
    ).resolves.toMatchObject({ status: 200 });
  });

  test("silences the default warning with a no-op handler", async () => {
    nock(baseURL).post("/experimental").reply(200, {});

    await createClient({ onExperimental: () => {} }).experimental();

    expect(emitWarning).not.toHaveBeenCalled();
  });
});

describe("default handler", () => {
  test("emits an ExperimentalWarning once per operation across clients", async () => {
    nock(baseURL).get("/experimental-once").times(3).reply(200, {});

    await createClient().experimentalOnce();
    await createClient().experimentalOnce();
    await createClient().experimentalOnce();

    expect(emitWarning).toHaveBeenCalledTimes(1);
    expect(emitWarning).toHaveBeenCalledWith(
      expect.stringContaining('"experimental-once" (GET /experimental-once)'),
      expect.objectContaining({
        type: "ExperimentalWarning",
        code: "MITTWALD_API_EXPERIMENTAL_OPERATION",
      }),
    );
  });
});
