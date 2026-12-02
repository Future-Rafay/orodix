import { beforeEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.hoisted(() => vi.fn());
const revalidatePathMock = vi.hoisted(() => vi.fn());
const createSupabaseServerClientMock = vi.hoisted(() => vi.fn());
const createSupabaseAdminClientMock = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: createSupabaseAdminClientMock,
}));

type TerminalResponse = {
  data: unknown;
  error: unknown;
};

type RpcResponse = {
  data: unknown;
  error: unknown;
};

function createSupabaseMock(options: {
  user?: { id: string } | null;
  userError?: unknown;
  terminalResponses: TerminalResponse[];
  rpcResponse?: RpcResponse;
}) {
  const calls: Array<{ table: string; operation?: string; payload?: unknown }> = [];

  class QueryBuilder {
    constructor(
      private readonly table: string,
      private operation?: string,
      private payload?: unknown,
    ) {}

    select() {
      return this;
    }

    eq() {
      return this;
    }

    neq() {
      return this;
    }

    order() {
      return this;
    }

    limit() {
      return this;
    }

    insert(payload: unknown) {
      this.operation = "insert";
      this.payload = payload;
      calls.push({ table: this.table, operation: this.operation, payload });
      return this;
    }

    update(payload: unknown) {
      this.operation = "update";
      this.payload = payload;
      calls.push({ table: this.table, operation: this.operation, payload });
      return this;
    }

    delete() {
      this.operation = "delete";
      calls.push({ table: this.table, operation: this.operation });
      return this;
    }

    single() {
      return Promise.resolve(options.terminalResponses.shift() ?? { data: null, error: null });
    }

    maybeSingle() {
      return Promise.resolve(options.terminalResponses.shift() ?? { data: null, error: null });
    }
  }

  const serverClient = {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: options.user === undefined ? { id: "user-1" } : options.user },
        error: options.userError ?? null,
      }),
    },
    from: (table: string) => new QueryBuilder(table),
  };

  const adminClient = {
    rpc: vi.fn().mockResolvedValue(options.rpcResponse ?? { data: null, error: null }),
    from: (table: string) => new QueryBuilder(table),
  };

  return {
    calls,
    client: serverClient,
    serverClient,
    adminClient,
  };
}

function buildOpenRegisterSuccessMockResponses() {
  return [
    { data: { role: "staff" }, error: null },
    {
      data: {
        id: "2c23e345-731a-459d-827c-77642782698f",
        tenant_id: "tenant-1",
        branch_id: "3c23e345-731a-459d-827c-77642782698f",
        code: "POS-1",
        name: "Front Register",
        is_active: true,
        require_open_session: true,
        default_inventory_location_id: null,
        config: {},
      },
      error: null,
    },
    { data: { id: "3c23e345-731a-459d-827c-77642782698f", code: "HQ", name: "Headquarters", is_default: true }, error: null },
    { data: null, error: null },
    { data: { id: "tenant-1", default_currency: "EUR" }, error: null },
    {
      data: {
        id: "session-1",
        tenant_id: "tenant-1",
        branch_id: "3c23e345-731a-459d-827c-77642782698f",
        terminal_id: "2c23e345-731a-459d-827c-77642782698f",
        status: "open",
        opening_cash_amount: 100,
      },
      error: null,
    },
    {
      data: {
        id: "session-1",
        tenant_id: "tenant-1",
        terminal_id: "2c23e345-731a-459d-827c-77642782698f",
        status: "open",
      },
      error: null,
    },
    {
      data: {
        id: "movement-1",
        tenant_id: "tenant-1",
        branch_id: "3c23e345-731a-459d-827c-77642782698f",
        terminal_id: "2c23e345-731a-459d-827c-77642782698f",
        register_session_id: "session-1",
        movement_type: "opening_float",
        amount: 100,
        currency_code: "EUR",
      },
      error: null,
    },
  ];
}

describe("action visibility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    redirectMock.mockImplementation((path: string) => {
      throw new Error(`NEXT_REDIRECT:${path}`);
    });
  });

  it("saveCategoryAction returns an explicit error on missing tenantId", async () => {
    const { saveCategoryAction } = await import("@/features/catalog/actions/catalog-actions");

    const result = await saveCategoryAction({
      locale: "en",
      tenantId: "",
      values: {
        code: "CAT-1",
        parentId: null,
        level: "category",
        isActive: true,
        nameTranslations: { en: "Category" },
      },
    });

    expect(result).toMatchObject({ ok: false, code: "missing-tenant", error: "Missing tenantId" });
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("saveCategoryAction returns Supabase insert errors and does not redirect", async () => {
    const supabase = createSupabaseMock({
      terminalResponses: [
        { data: { tenant_id: "tenant-1", role: "owner" }, error: null },
        {
          data: null,
          error: {
            message: "new row violates row-level security policy",
            code: "42501",
            details: "RLS rejected insert",
            hint: "check tenant membership",
          },
        },
      ],
    });
    createSupabaseServerClientMock.mockResolvedValue(supabase.serverClient);
    const { saveCategoryAction } = await import("@/features/catalog/actions/catalog-actions");

    const result = await saveCategoryAction({
      locale: "en",
      tenantId: "tenant-1",
      values: {
        code: "CAT-1",
        parentId: null,
        level: "category",
        isActive: true,
        nameTranslations: { en: "Category" },
      },
    });

    expect(result).toMatchObject({
      ok: false,
      code: "42501",
      error: "new row violates row-level security policy",
    });
    expect(redirectMock).not.toHaveBeenCalled();
    expect(supabase.calls).toContainEqual(
      expect.objectContaining({
        table: "catalog_categories",
        operation: "insert",
      }),
    );
  });

  it("openRegisterSessionAction returns detailed Supabase insert errors", async () => {
    const supabase = createSupabaseMock({
      user: { id: "user-1" },
      terminalResponses: [
        { data: { role: "staff" }, error: null },
        {
          data: {
            id: "2c23e345-731a-459d-827c-77642782698f",
            tenant_id: "tenant-1",
            branch_id: "3c23e345-731a-459d-827c-77642782698f",
            code: "POS-1",
            name: "Front Register",
            is_active: true,
            require_open_session: true,
            default_inventory_location_id: null,
            config: {},
          },
          error: null,
        },
        { data: { id: "3c23e345-731a-459d-827c-77642782698f", code: "HQ", name: "Headquarters", is_default: true }, error: null },
        { data: null, error: null },
        { data: { id: "tenant-1", default_currency: "EUR" }, error: null },
        {
          data: null,
          error: {
            message: "new row violates row-level security policy",
            code: "42501",
            details: "RLS rejected insert",
            hint: "check tenant membership",
          },
        },
      ],
    });
    createSupabaseServerClientMock.mockResolvedValue(supabase.serverClient);
    const { openRegisterSessionAction } = await import("@/features/pos/actions/pos-actions");

    const result = await openRegisterSessionAction({
      locale: "en",
      tenantId: "tenant-1",
      values: {
        terminalId: "2c23e345-731a-459d-827c-77642782698f",
        openingCashAmount: 100,
        note: "n/a",
      },
    });

    expect(result).toMatchObject({
      ok: false,
      code: "42501",
      error: "new row violates row-level security policy",
      details: {
        table: "pos_register_sessions",
        operation: "insert",
        payloadSummary: {
          tenantId: "tenant-1",
          terminalId: "2c23e345-731a-459d-827c-77642782698f",
          branchId: "3c23e345-731a-459d-827c-77642782698f",
          openingCashAmount: 100,
        },
        supabase: {
          details: "RLS rejected insert",
          hint: "check tenant membership",
        },
      },
    });
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("openRegisterSessionAction returns specific errors for missing tenantId", async () => {
    const { openRegisterSessionAction } = await import("@/features/pos/actions/pos-actions");

    const result = await openRegisterSessionAction({
      locale: "en",
      tenantId: "",
      values: {
        terminalId: "2c23e345-731a-459d-827c-77642782698f",
        openingCashAmount: 100,
        note: "n/a",
      },
    });

    expect(result).toMatchObject({
      ok: false,
      code: "missing-tenant",
      error: "Missing tenantId",
    });
  });

  it("openRegisterSessionAction returns specific errors for unauthenticated users", async () => {
    const supabase = createSupabaseMock({
      user: null,
      terminalResponses: [],
    });
    createSupabaseServerClientMock.mockResolvedValue(supabase.serverClient);
    const { openRegisterSessionAction } = await import("@/features/pos/actions/pos-actions");

    const result = await openRegisterSessionAction({
      locale: "en",
      tenantId: "tenant-1",
      values: {
        terminalId: "2c23e345-731a-459d-827c-77642782698f",
        openingCashAmount: 100,
        note: "n/a",
      },
    });

    expect(result).toMatchObject({
      ok: false,
      code: "missing-user",
      error: "Missing authenticated user",
    });
  });

  it("openRegisterSessionAction blocks inactive terminals", async () => {
    const supabase = createSupabaseMock({
      user: { id: "user-1" },
      terminalResponses: [
        { data: { role: "staff" }, error: null },
        {
          data: {
            id: "2c23e345-731a-459d-827c-77642782698f",
            tenant_id: "tenant-1",
            branch_id: "3c23e345-731a-459d-827c-77642782698f",
            code: "POS-1",
            name: "Front Register",
            is_active: false,
            require_open_session: true,
            default_inventory_location_id: null,
            config: {},
          },
          error: null,
        },
      ],
    });
    createSupabaseServerClientMock.mockResolvedValue(supabase.serverClient);
    const { openRegisterSessionAction } = await import("@/features/pos/actions/pos-actions");

    const result = await openRegisterSessionAction({
      locale: "en",
      tenantId: "tenant-1",
      values: {
        terminalId: "2c23e345-731a-459d-827c-77642782698f",
        openingCashAmount: 100,
        note: "n/a",
      },
    });

    expect(result).toMatchObject({
      ok: false,
      code: "terminal-inactive",
      error: "POS terminal is inactive.",
    });
  });

  it("openRegisterSessionAction blocks terminals without branches", async () => {
    const supabase = createSupabaseMock({
      user: { id: "user-1" },
      terminalResponses: [
        { data: { role: "staff" }, error: null },
        {
          data: {
            id: "2c23e345-731a-459d-827c-77642782698f",
            tenant_id: "tenant-1",
            branch_id: null,
            code: "POS-1",
            name: "Front Register",
            is_active: true,
            require_open_session: true,
            default_inventory_location_id: null,
            config: {},
          },
          error: null,
        },
      ],
    });
    createSupabaseServerClientMock.mockResolvedValue(supabase.serverClient);
    const { openRegisterSessionAction } = await import("@/features/pos/actions/pos-actions");

    const result = await openRegisterSessionAction({
      locale: "en",
      tenantId: "tenant-1",
      values: {
        terminalId: "2c23e345-731a-459d-827c-77642782698f",
        openingCashAmount: 100,
        note: "n/a",
      },
    });

    expect(result).toMatchObject({
      ok: false,
      code: "terminal-missing-branch",
      error: "POS terminal has no branch assigned.",
    });
  });

  it("openRegisterSessionAction blocks duplicate open sessions", async () => {
    const supabase = createSupabaseMock({
      user: { id: "user-1" },
      terminalResponses: [
        { data: { role: "staff" }, error: null },
        {
          data: {
            id: "2c23e345-731a-459d-827c-77642782698f",
            tenant_id: "tenant-1",
            branch_id: "3c23e345-731a-459d-827c-77642782698f",
            code: "POS-1",
            name: "Front Register",
            is_active: true,
            require_open_session: true,
            default_inventory_location_id: null,
            config: {},
          },
          error: null,
        },
        { data: { id: "3c23e345-731a-459d-827c-77642782698f", code: "HQ", name: "Headquarters", is_default: true }, error: null },
        {
          data: {
            id: "session-open",
            terminal_id: "2c23e345-731a-459d-827c-77642782698f",
            status: "open",
          },
          error: null,
        },
      ],
    });
    createSupabaseServerClientMock.mockResolvedValue(supabase.serverClient);
    const { openRegisterSessionAction } = await import("@/features/pos/actions/pos-actions");

    const result = await openRegisterSessionAction({
      locale: "en",
      tenantId: "tenant-1",
      values: {
        terminalId: "2c23e345-731a-459d-827c-77642782698f",
        openingCashAmount: 100,
        note: "n/a",
      },
    });

    expect(result).toMatchObject({
      ok: false,
      code: "open-session-exists",
      error: "This terminal already has an open register session.",
    });
  });

  it("openRegisterSessionAction returns the opened session id and records opening cash movement", async () => {
    const supabase = createSupabaseMock({
      user: { id: "user-1" },
      terminalResponses: buildOpenRegisterSuccessMockResponses(),
    });
    createSupabaseServerClientMock.mockResolvedValue(supabase.serverClient);
    const { openRegisterSessionAction } = await import("@/features/pos/actions/pos-actions");

    const result = await openRegisterSessionAction({
      locale: "en",
      tenantId: "tenant-1",
      values: {
        terminalId: "2c23e345-731a-459d-827c-77642782698f",
        openingCashAmount: 100,
        note: "n/a",
      },
    });

    expect(result).toMatchObject({
      ok: true,
      data: { sessionId: "session-1" },
    });
    expect(supabase.calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ table: "pos_register_sessions", operation: "insert" }),
        expect.objectContaining({ table: "pos_cash_movements", operation: "insert" }),
      ]),
    );
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("openRegisterSessionAction returns insert details for cash movement failures", async () => {
    const supabase = createSupabaseMock({
      user: { id: "user-1" },
      terminalResponses: [
        { data: { role: "staff" }, error: null },
        {
          data: {
            id: "2c23e345-731a-459d-827c-77642782698f",
            tenant_id: "tenant-1",
            branch_id: "3c23e345-731a-459d-827c-77642782698f",
            code: "POS-1",
            name: "Front Register",
            is_active: true,
            require_open_session: true,
            default_inventory_location_id: null,
            config: {},
          },
          error: null,
        },
        { data: { id: "3c23e345-731a-459d-827c-77642782698f", code: "HQ", name: "Headquarters", is_default: true }, error: null },
        { data: null, error: null },
        { data: { id: "tenant-1", default_currency: "EUR" }, error: null },
        {
          data: {
            id: "session-1",
            tenant_id: "tenant-1",
            branch_id: "3c23e345-731a-459d-827c-77642782698f",
            terminal_id: "2c23e345-731a-459d-827c-77642782698f",
            status: "open",
            opening_cash_amount: 100,
          },
          error: null,
        },
        {
          data: {
            id: "session-1",
            tenant_id: "tenant-1",
            terminal_id: "2c23e345-731a-459d-827c-77642782698f",
            status: "open",
          },
          error: null,
        },
        {
          data: null,
          error: {
            message: "new row violates row-level security policy",
            code: "42501",
            details: "RLS rejected cash movement insert",
            hint: "allow staff inserts on pos_cash_movements",
          },
        },
      ],
    });
    createSupabaseServerClientMock.mockResolvedValue(supabase.serverClient);
    const { openRegisterSessionAction } = await import("@/features/pos/actions/pos-actions");

    const result = await openRegisterSessionAction({
      locale: "en",
      tenantId: "tenant-1",
      values: {
        terminalId: "2c23e345-731a-459d-827c-77642782698f",
        openingCashAmount: 100,
        note: "n/a",
      },
    });

    expect(result).toMatchObject({
      ok: false,
      code: "42501",
      error: "new row violates row-level security policy",
      details: {
        table: "pos_cash_movements",
        operation: "insert",
        supabase: {
          details: "RLS rejected cash movement insert",
          hint: "allow staff inserts on pos_cash_movements",
        },
      },
    });
  });

  it("saveTaxProfileAction returns the inserted id after read-back verification", async () => {
    const supabase = createSupabaseMock({
      terminalResponses: [
        { data: { tenant_id: "tenant-1", role: "owner" }, error: null },
        { data: { id: "tax-1", tenant_id: "tenant-1", code: "VAT" }, error: null },
        { data: { id: "tax-1", tenant_id: "tenant-1", code: "VAT" }, error: null },
      ],
    });
    createSupabaseServerClientMock.mockResolvedValue(supabase.serverClient);
    const { saveTaxProfileAction } = await import("@/features/catalog/actions/catalog-actions");

    const result = await saveTaxProfileAction({
      locale: "en",
      tenantId: "tenant-1",
      values: {
        code: "VAT",
        name: "VAT",
        ratePercent: 8.1,
        mode: "exclusive",
        isDefault: false,
        isActive: true,
      },
    });

    expect(result).toMatchObject({ ok: true, data: { id: "tax-1" } });
    expect(revalidatePathMock).toHaveBeenCalledWith("/en/catalog/tax-profiles");
  });
});

