import YahooFinanceImport from "yahoo-finance2";

type YahooFinanceConstructor = typeof YahooFinanceImport;
type YahooFinanceClient = InstanceType<YahooFinanceConstructor>;

let client: YahooFinanceClient | null = null;

function resolveConstructor(): YahooFinanceConstructor {
  const mod = YahooFinanceImport as YahooFinanceConstructor & {
    default?: YahooFinanceConstructor;
  };

  const ctor = mod.default ?? mod;

  if (typeof ctor !== "function") {
    throw new Error("Failed to load YahooFinance constructor from yahoo-finance2.");
  }

  return ctor;
}

const YAHOO_TIMEOUT_MS = 10_000;

function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const timeoutSignal = AbortSignal.timeout(YAHOO_TIMEOUT_MS);
  const signal = init?.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;

  return fetch(input, {
    ...init,
    signal,
  });
}

export function getYahooFinance(): YahooFinanceClient {
  if (!client) {
    const YahooFinance = resolveConstructor();
    client = new YahooFinance({
      suppressNotices: ["yahooSurvey"],
      fetch: fetchWithTimeout,
      queue: {
        concurrency: 4,
        interval: 100,
      },
    });
  }

  return client;
}
