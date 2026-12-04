import crypto from "crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getLocalDb,
  persistDb,
  queryAll,
  queryOne,
} from "@/lib/db/local-db";
import type {
  PaperPortfolioSummary,
  PaperPosition,
  PaperTransaction,
} from "@/types/domain";

export async function getOrCreatePaperPortfolio(
  userId: string
): Promise<{
  portfolio: PaperPortfolioSummary;
  positions: PaperPosition[];
  transactions: PaperTransaction[];
}> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    let { data: pf } = await admin
      .from("paper_portfolios")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (!pf) {
      const { data: created } = await admin
        .from("paper_portfolios")
        .insert({
          user_id: userId,
          starting_balance: 10000,
          cash_balance: 10000,
          realized_pnl: 0,
          created_at: now,
          updated_at: now,
        })
        .select("*")
        .single();
      pf = created;
    }

    const { data: posRows } = await admin
      .from("paper_positions")
      .select("*")
      .eq("user_id", userId)
      .order("opened_at", { ascending: false });

    const { data: txRows } = await admin
      .from("paper_transactions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);

    const positions: PaperPosition[] = (posRows ?? []).map((p) => {
      const shares = Number(p.shares);
      const currentPrice = Number(p.current_price);
      const costBasis = Number(p.cost_basis);
      const currentValue = p.status === "open" ? shares * currentPrice : 0;
      const unrealizedPnl = p.status === "open" ? currentValue - costBasis : 0;
      return {
        id: p.id,
        portfolioId: p.portfolio_id,
        marketId: p.market_id,
        marketTitle: p.market_title,
        platform: p.platform,
        side: p.side,
        shares,
        entryPrice: Number(p.entry_price),
        currentPrice,
        costBasis,
        currentValue,
        unrealizedPnl,
        realizedPnl: Number(p.realized_pnl),
        status: p.status,
        openedAt: p.opened_at,
        closedAt: p.closed_at,
      };
    });

    const openValue = positions
      .filter((p) => p.status === "open")
      .reduce((acc, p) => acc + p.currentValue, 0);
    const unrealizedPnl = positions
      .filter((p) => p.status === "open")
      .reduce((acc, p) => acc + p.unrealizedPnl, 0);

    const cashBalance = Number(pf?.cash_balance ?? 10000);

    return {
      portfolio: {
        id: pf!.id,
        userId,
        startingBalance: Number(pf?.starting_balance ?? 10000),
        cashBalance,
        realizedPnl: Number(pf?.realized_pnl ?? 0),
        unrealizedPnl,
        totalEquity: cashBalance + openValue,
        isSimulated: true,
      },
      positions,
      transactions: (txRows ?? []).map((t) => ({
        id: t.id,
        marketTitle: t.market_title,
        action: t.action,
        side: t.side,
        shares: Number(t.shares),
        price: Number(t.price),
        amountUsd: Number(t.amount_usd),
        realizedPnl: Number(t.realized_pnl),
        createdAt: t.created_at,
      })),
    };
  }

  const db = await getLocalDb();
  let pf = queryOne<Record<string, unknown>>(
    db,
    "SELECT * FROM paper_portfolios WHERE user_id = ?",
    [userId]
  );

  if (!pf) {
    const id = crypto.randomUUID();
    db.run(
      `INSERT INTO paper_portfolios (id, user_id, starting_balance, cash_balance, realized_pnl, created_at, updated_at)
       VALUES (?, ?, 10000.0, 10000.0, 0.0, ?, ?)`,
      [id, userId, now, now]
    );
    persistDb(db);
    pf = queryOne<Record<string, unknown>>(
      db,
      "SELECT * FROM paper_portfolios WHERE user_id = ?",
      [userId]
    );
  }

  const posRows = queryAll<Record<string, unknown>>(
    db,
    "SELECT * FROM paper_positions WHERE user_id = ? ORDER BY opened_at DESC",
    [userId]
  );
  const txRows = queryAll<Record<string, unknown>>(
    db,
    "SELECT * FROM paper_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
    [userId]
  );

  const positions: PaperPosition[] = posRows.map((p) => {
    const shares = Number(p.shares);
    const currentPrice = Number(p.current_price);
    const costBasis = Number(p.cost_basis);
    const status = String(p.status) as "open" | "closed";
    const currentValue = status === "open" ? shares * currentPrice : 0;
    const unrealizedPnl = status === "open" ? currentValue - costBasis : 0;
    return {
      id: String(p.id),
      portfolioId: String(p.portfolio_id),
      marketId: p.market_id ? String(p.market_id) : null,
      marketTitle: String(p.market_title),
      platform: String(p.platform),
      side: String(p.side) as "YES" | "NO",
      shares,
      entryPrice: Number(p.entry_price),
      currentPrice,
      costBasis,
      currentValue,
      unrealizedPnl,
      realizedPnl: Number(p.realized_pnl),
      status,
      openedAt: String(p.opened_at),
      closedAt: p.closed_at ? String(p.closed_at) : null,
    };
  });

  const openValue = positions
    .filter((p) => p.status === "open")
    .reduce((acc, p) => acc + p.currentValue, 0);
  const unrealizedPnl = positions
    .filter((p) => p.status === "open")
    .reduce((acc, p) => acc + p.unrealizedPnl, 0);

  const cashBalance = Number(pf!.cash_balance);

  return {
    portfolio: {
      id: String(pf!.id),
      userId,
      startingBalance: Number(pf!.starting_balance),
      cashBalance,
      realizedPnl: Number(pf!.realized_pnl),
      unrealizedPnl,
      totalEquity: cashBalance + openValue,
      isSimulated: true,
    },
    positions,
    transactions: txRows.map((t) => ({
      id: String(t.id),
      marketTitle: String(t.market_title),
      action: String(t.action) as PaperTransaction["action"],
      side: t.side ? (String(t.side) as "YES" | "NO") : null,
      shares: Number(t.shares),
      price: Number(t.price),
      amountUsd: Number(t.amount_usd),
      realizedPnl: Number(t.realized_pnl),
      createdAt: String(t.created_at),
    })),
  };
}

export async function openSimulatedPosition(params: {
  userId: string;
  marketId?: string | null;
  marketTitle: string;
  platform: string;
  side: "YES" | "NO";
  amountUsd: number;
  entryPrice: number;
}) {
  const { portfolio } = await getOrCreatePaperPortfolio(params.userId);
  if (params.amountUsd > portfolio.cashBalance) {
    throw new Error("Insufficient virtual cash balance for this simulated position.");
  }

  const shares = Number((params.amountUsd / params.entryPrice).toFixed(4));
  const now = new Date().toISOString();
  const posId = crypto.randomUUID();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin.from("paper_positions").insert({
      id: posId,
      portfolio_id: portfolio.id,
      user_id: params.userId,
      market_id: params.marketId ?? null,
      market_title: params.marketTitle,
      platform: params.platform,
      side: params.side,
      shares,
      entry_price: params.entryPrice,
      current_price: params.entryPrice,
      cost_basis: params.amountUsd,
      status: "open",
      realized_pnl: 0,
      opened_at: now,
    });

    await admin
      .from("paper_portfolios")
      .update({
        cash_balance: Number((portfolio.cashBalance - params.amountUsd).toFixed(2)),
        updated_at: now,
      })
      .eq("id", portfolio.id);

    await admin.from("paper_transactions").insert({
      portfolio_id: portfolio.id,
      user_id: params.userId,
      position_id: posId,
      market_title: params.marketTitle,
      action: "BUY",
      side: params.side,
      shares,
      price: params.entryPrice,
      amount_usd: params.amountUsd,
      realized_pnl: 0,
      created_at: now,
    });

    return getOrCreatePaperPortfolio(params.userId);
  }

  const db = await getLocalDb();
  db.run(
    `INSERT INTO paper_positions (id, portfolio_id, user_id, market_id, market_title, platform, side, shares, entry_price, current_price, cost_basis, status, realized_pnl, opened_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 0, ?)`,
    [
      posId,
      portfolio.id,
      params.userId,
      params.marketId ?? null,
      params.marketTitle,
      params.platform,
      params.side,
      shares,
      params.entryPrice,
      params.entryPrice,
      params.amountUsd,
      now,
    ]
  );

  db.run(
    `UPDATE paper_portfolios SET cash_balance = ?, updated_at = ? WHERE id = ?`,
    [Number((portfolio.cashBalance - params.amountUsd).toFixed(2)), now, portfolio.id]
  );

  db.run(
    `INSERT INTO paper_transactions (id, portfolio_id, user_id, position_id, market_title, action, side, shares, price, amount_usd, realized_pnl, created_at)
     VALUES (?, ?, ?, ?, ?, 'BUY', ?, ?, ?, ?, 0, ?)`,
    [
      crypto.randomUUID(),
      portfolio.id,
      params.userId,
      posId,
      params.marketTitle,
      params.side,
      shares,
      params.entryPrice,
      params.amountUsd,
      now,
    ]
  );

  persistDb(db);
  return getOrCreatePaperPortfolio(params.userId);
}

export async function closeSimulatedPosition(params: {
  userId: string;
  positionId: string;
  exitPrice?: number;
}) {
  const { portfolio, positions } = await getOrCreatePaperPortfolio(params.userId);
  const pos = positions.find((p) => p.id === params.positionId && p.status === "open");
  if (!pos) {
    throw new Error("Open simulated position not found.");
  }

  const closePrice = params.exitPrice ?? pos.currentPrice;
  const proceeds = Number((pos.shares * closePrice).toFixed(2));
  const realized = Number((proceeds - pos.costBasis).toFixed(2));
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin
      .from("paper_positions")
      .update({
        status: "closed",
        current_price: closePrice,
        realized_pnl: realized,
        closed_at: now,
      })
      .eq("id", pos.id)
      .eq("user_id", params.userId);

    await admin
      .from("paper_portfolios")
      .update({
        cash_balance: Number((portfolio.cashBalance + proceeds).toFixed(2)),
        realized_pnl: Number((portfolio.realizedPnl + realized).toFixed(2)),
        updated_at: now,
      })
      .eq("id", portfolio.id);

    await admin.from("paper_transactions").insert({
      portfolio_id: portfolio.id,
      user_id: params.userId,
      position_id: pos.id,
      market_title: pos.marketTitle,
      action: "SELL",
      side: pos.side,
      shares: pos.shares,
      price: closePrice,
      amount_usd: proceeds,
      realized_pnl: realized,
      created_at: now,
    });

    return getOrCreatePaperPortfolio(params.userId);
  }

  const db = await getLocalDb();
  db.run(
    `UPDATE paper_positions SET status = 'closed', current_price = ?, realized_pnl = ?, closed_at = ? WHERE id = ? AND user_id = ?`,
    [closePrice, realized, now, pos.id, params.userId]
  );
  db.run(
    `UPDATE paper_portfolios SET cash_balance = ?, realized_pnl = ?, updated_at = ? WHERE id = ?`,
    [
      Number((portfolio.cashBalance + proceeds).toFixed(2)),
      Number((portfolio.realizedPnl + realized).toFixed(2)),
      now,
      portfolio.id,
    ]
  );
  db.run(
    `INSERT INTO paper_transactions (id, portfolio_id, user_id, position_id, market_title, action, side, shares, price, amount_usd, realized_pnl, created_at)
     VALUES (?, ?, ?, ?, ?, 'SELL', ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      portfolio.id,
      params.userId,
      pos.id,
      pos.marketTitle,
      pos.side,
      pos.shares,
      closePrice,
      proceeds,
      realized,
      now,
    ]
  );

  persistDb(db);
  return getOrCreatePaperPortfolio(params.userId);
}

export async function resetSimulatedPortfolio(userId: string) {
  const { portfolio } = await getOrCreatePaperPortfolio(userId);
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient();
    await admin.from("paper_positions").delete().eq("user_id", userId);
    await admin
      .from("paper_portfolios")
      .update({
        starting_balance: 10000,
        cash_balance: 10000,
        realized_pnl: 0,
        updated_at: now,
      })
      .eq("id", portfolio.id);
    await admin.from("paper_transactions").insert({
      portfolio_id: portfolio.id,
      user_id: userId,
      market_title: "Portfolio Virtual Balance Reset",
      action: "RESET",
      shares: 0,
      price: 0,
      amount_usd: 10000,
      realized_pnl: 0,
      created_at: now,
    });
    return getOrCreatePaperPortfolio(userId);
  }

  const db = await getLocalDb();
  db.run("DELETE FROM paper_positions WHERE user_id = ?", [userId]);
  db.run(
    `UPDATE paper_portfolios SET starting_balance = 10000.0, cash_balance = 10000.0, realized_pnl = 0.0, updated_at = ? WHERE id = ?`,
    [now, portfolio.id]
  );
  db.run(
    `INSERT INTO paper_transactions (id, portfolio_id, user_id, market_title, action, shares, price, amount_usd, realized_pnl, created_at)
     VALUES (?, ?, ?, 'Portfolio Virtual Balance Reset', 'RESET', 0, 0, 10000.0, 0, ?)`,
    [crypto.randomUUID(), portfolio.id, userId, now]
  );
  persistDb(db);
  return getOrCreatePaperPortfolio(userId);
}
