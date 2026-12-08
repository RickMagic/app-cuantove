import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Minus,
  Plus,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import type { CartCurrency, CartItem } from '../../hooks/useMarketCart';
import type {
  ExchangeRate,
  NumberLocale,
  RateKey,
} from '../../types/currency';
import { copyToClipboard } from '../../utils/clipboard';
import { formatAmount } from '../../utils/format';
import { BentoCard } from './BentoCard';
import { IosBottomSheet } from './IosBottomSheet';

const BUDGET_PRESETS = [20, 35, 40, 60, 100] as const;

export interface MarketCartSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: CartItem[];
  budgetUsd: number | null;
  activeCount: number;
  rates: Partial<Record<RateKey, ExchangeRate>>;
  locale: NumberLocale;
  onAddItem: (input: {
    name: string;
    currency: CartCurrency;
    unitPrice: number;
    iva: boolean;
  }) => void;
  onToggleItem: (id: string) => void;
  onIncrementQty: (id: string) => void;
  onDecrementQty: (id: string) => void;
  onRemoveItem: (id: string) => void;
  onClearCart: () => void;
  onSetBudgetUsd: (budget: number | null) => void;
  onCopiedList: (message: string) => void;
}

function currencySymbol(cur: CartCurrency): string {
  if (cur === 'VES') return 'Bs ';
  if (cur === 'EUR') return '€';
  return '$';
}

function computeItemVes(
  item: CartItem,
  bcvUsd: number,
  bcvEur: number,
): number {
  const ivaMult = item.iva ? 1.16 : 1;
  if (item.currency === 'VES') return item.unitPrice * item.qty * ivaMult;
  if (item.currency === 'EUR') {
    return item.unitPrice * item.qty * bcvEur * ivaMult;
  }
  return item.unitPrice * item.qty * bcvUsd * ivaMult;
}

export function MarketCartSheet({
  open,
  onOpenChange,
  items,
  budgetUsd,
  activeCount,
  rates,
  locale,
  onAddItem,
  onToggleItem,
  onIncrementQty,
  onDecrementQty,
  onRemoveItem,
  onClearCart,
  onSetBudgetUsd,
  onCopiedList,
}: MarketCartSheetProps) {
  const [addCurrency, setAddCurrency] = useState<CartCurrency>('USD');
  const [priceInput, setPriceInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [addIva, setAddIva] = useState(false);
  const [budgetEditorOpen, setBudgetEditorOpen] = useState(false);
  const [customBudgetInput, setCustomBudgetInput] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [justCopiedWa, setJustCopiedWa] = useState(false);

  const bcvRate = rates.bcv?.vesPerUnit ?? 0;
  const eurRate = rates.euro?.vesPerUnit ?? bcvRate;
  const usdtRate = rates.usdt?.vesPerUnit ?? 0;

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      setBudgetEditorOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!confirmClear) return;
    const t = window.setTimeout(() => setConfirmClear(false), 3200);
    return () => window.clearTimeout(t);
  }, [confirmClear]);

  const totals = useMemo(() => {
    const activeItems = items.filter((item) => item.checked);
    const totalVes = activeItems.reduce(
      (sum, item) => sum + computeItemVes(item, bcvRate, eurRate),
      0,
    );
    const totalUsdBcv = bcvRate > 0 ? totalVes / bcvRate : 0;
    const totalUsdt = usdtRate > 0 ? totalVes / usdtRate : 0;
    const savingsUsd =
      totalUsdt > 0 ? Math.max(0, totalUsdBcv - totalUsdt) : 0;
    return { activeItems, totalVes, totalUsdBcv, totalUsdt, savingsUsd };
  }, [items, bcvRate, eurRate, usdtRate]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = priceInput.replace(',', '.').trim();
    const val = Number.parseFloat(normalized);
    if (!Number.isFinite(val) || val <= 0) return;

    onAddItem({
      name: nameInput.trim(),
      currency: addCurrency,
      unitPrice: val,
      iva: addIva,
    });
    setPriceInput('');
    setNameInput('');
  };

  const handleSaveCustomBudget = () => {
    const val = Number.parseFloat(customBudgetInput.replace(',', '.').trim());
    if (Number.isFinite(val) && val > 0) {
      onSetBudgetUsd(val);
      setCustomBudgetInput('');
      setBudgetEditorOpen(false);
    }
  };

  const handleClearClick = () => {
    if (items.length === 0) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    onClearCart();
    setConfirmClear(false);
  };

  const handleCopyWhatsApp = async () => {
    if (totals.activeItems.length === 0) return;
    const lines = [
      '🛒 *Carrito CuantoVE*',
      ...totals.activeItems.map((it) => {
        const ves = computeItemVes(it, bcvRate, eurRate);
        const qtyPrefix = it.qty > 1 ? `${it.qty}× ` : '';
        const ivaTag = it.iva ? ' (+IVA)' : '';
        return `• ${qtyPrefix}${it.name}${ivaTag}: Bs ${formatAmount(ves, locale, 2)}`;
      }),
      '──────────',
      `Total BCV: *Bs ${formatAmount(totals.totalVes, locale, 2)}* ($${formatAmount(totals.totalUsdBcv, locale, 2)})`,
    ];
    if (totals.totalUsdt > 0) {
      lines.push(
        `En USDT P2P: *${formatAmount(totals.totalUsdt, locale, 2)} USDT*`,
      );
    }

    const ok = await copyToClipboard(lines.join('\n'));
    if (ok) {
      setJustCopiedWa(true);
      onCopiedList('Lista copiada para WhatsApp');
      window.setTimeout(() => setJustCopiedWa(false), 1800);
    }
  };

  const subtitleText =
    bcvRate > 0
      ? `BCV ${formatAmount(bcvRate, locale, 2)}${usdtRate > 0 ? ` · USDT ${formatAmount(usdtRate, locale, 2)}` : ''}`
      : 'Suma productos en $, Bs o € al instante';

  const budgetPct =
    budgetUsd && budgetUsd > 0 ? (totals.totalUsdBcv / budgetUsd) * 100 : 0;
  const budgetDiff = budgetUsd ? budgetUsd - totals.totalUsdBcv : 0;
  const budgetTone =
    budgetDiff < 0 ? 'red' : budgetPct >= 78 ? 'orange' : 'green';
  const budgetBarColor =
    budgetTone === 'red'
      ? 'var(--ios-red)'
      : budgetTone === 'orange'
        ? 'var(--ios-orange)'
        : 'var(--ios-green)';

  return (
    <IosBottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Carrito de mercado"
      description={subtitleText}
      headerAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBudgetEditorOpen((v) => !v)}
            className="ios-press cursor-pointer rounded-full border-0 px-2.5 py-1 text-[11.5px] font-semibold tabular-nums"
            style={{
              backgroundColor: budgetUsd
                ? 'var(--ios-blue-soft)'
                : 'var(--ios-fill-tertiary)',
              color: budgetUsd
                ? 'var(--ios-blue)'
                : 'var(--ios-label-secondary)',
            }}
          >
            {budgetUsd ? `Tope $${formatAmount(budgetUsd, locale, 0)}` : 'Tope'}
          </button>

          {items.length > 0 ? (
            <button
              type="button"
              onClick={handleClearClick}
              aria-label={confirmClear ? 'Confirmar vaciar carrito' : 'Vaciar carrito'}
              className="ios-press inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-full border-0 px-2.5 text-[11.5px] font-semibold"
              style={{
                backgroundColor: confirmClear
                  ? 'var(--ios-red-soft)'
                  : 'var(--ios-fill-tertiary)',
                color: confirmClear
                  ? 'var(--ios-red)'
                  : 'var(--ios-label-secondary)',
              }}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={2.1} />
              {confirmClear ? <span>¿Vaciar?</span> : null}
            </button>
          ) : null}
        </div>
      }
    >
      {/* Selector plegable de presupuesto */}
      {budgetEditorOpen ? (
        <BentoCard variant="solid" radius="md" className="space-y-2.5 p-3">
          <div className="flex items-center justify-between text-[12px]">
            <span
              className="font-semibold"
              style={{ color: 'var(--ios-label-secondary)' }}
            >
              Presupuesto máximo (USD BCV)
            </span>
            {budgetUsd ? (
              <button
                type="button"
                onClick={() => {
                  onSetBudgetUsd(null);
                  setBudgetEditorOpen(false);
                }}
                className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-semibold"
                style={{ color: 'var(--ios-red)' }}
              >
                Quitar tope
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {BUDGET_PRESETS.map((preset) => {
              const active = budgetUsd === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    onSetBudgetUsd(preset);
                    setBudgetEditorOpen(false);
                  }}
                  className="ios-press cursor-pointer rounded-[10px] border-0 py-1.5 text-[12px] font-semibold tabular-nums"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--ios-cta-bg)',
                          color: '#FFFFFF',
                        }
                      : {
                          backgroundColor: 'var(--ios-fill-tertiary)',
                          color: 'var(--ios-label-primary)',
                        }
                  }
                >
                  ${preset}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              inputMode="decimal"
              value={customBudgetInput}
              onChange={(e) => setCustomBudgetInput(e.target.value)}
              placeholder="Otro tope en $ (ej. 75)"
              className="min-w-0 flex-1 rounded-[10px] px-2.5 py-1.5 text-[13px] font-medium tabular-nums outline-none"
              style={{
                backgroundColor: 'var(--ios-fill-tertiary)',
                color: 'var(--ios-label-primary)',
                border: '0.5px solid var(--ios-separator)',
              }}
            />
            <button
              type="button"
              onClick={handleSaveCustomBudget}
              className="ios-press cursor-pointer rounded-[10px] border-0 px-3 py-1.5 text-[12.5px] font-bold text-white"
              style={{ backgroundColor: 'var(--ios-blue)' }}
            >
              Fijar
            </button>
          </div>
        </BentoCard>
      ) : null}

      {/* Tarjeta Resumen Viva (Total BCV + Ahorro USDT + Barra de Presupuesto) */}
      <BentoCard variant="solid" radius="md" className="space-y-3 p-3.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div
              className="flex items-center gap-1.5 text-[11.5px] font-medium"
              style={{ color: 'var(--ios-label-secondary)' }}
            >
              <span>Total a pagar (BCV)</span>
              <span
                className="rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums"
                style={{
                  backgroundColor: 'var(--ios-blue-soft)',
                  color: 'var(--ios-blue)',
                }}
              >
                {activeCount === 1 ? '1 prod.' : `${activeCount} prod.`}
              </span>
            </div>
            <div className="mt-1 truncate text-[26px] leading-none font-bold tracking-[-0.03em] tabular-nums">
              Bs {formatAmount(totals.totalVes, locale, 2)}
            </div>
            <div
              className="mt-1 text-[12px] font-medium tabular-nums"
              style={{ color: 'var(--ios-label-secondary)' }}
            >
              Equivale a ${formatAmount(totals.totalUsdBcv, locale, 2)} BCV
            </div>
          </div>

          {totals.totalUsdt > 0 ? (
            <div
              className="shrink-0 rounded-[13px] px-2.5 py-2 text-right"
              style={{ backgroundColor: 'var(--ios-green-soft)' }}
            >
              <div
                className="text-[10px] font-semibold"
                style={{ color: 'var(--ios-green)' }}
              >
                En USDT P2P
              </div>
              <div
                className="text-[14.5px] leading-tight font-bold tabular-nums"
                style={{ color: 'var(--ios-green)' }}
              >
                {formatAmount(totals.totalUsdt, locale, 2)} USDT
              </div>
              {totals.savingsUsd > 0 ? (
                <div
                  className="text-[10px] font-semibold tabular-nums"
                  style={{ color: 'var(--ios-green)' }}
                >
                  Ahorras ${formatAmount(totals.savingsUsd, locale, 2)}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Barra de Presupuesto */}
        {budgetUsd ? (
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold tabular-nums">
              <span style={{ color: budgetBarColor }}>
                {budgetDiff < 0
                  ? `Te pasaste por $${formatAmount(Math.abs(budgetDiff), locale, 2)}`
                  : budgetPct >= 78
                    ? `Cerca del tope · Quedan $${formatAmount(budgetDiff, locale, 2)}`
                    : `Disponible: $${formatAmount(budgetDiff, locale, 2)}`}
              </span>
              <span style={{ color: 'var(--ios-label-secondary)' }}>
                {Math.round(budgetPct)}% de ${formatAmount(budgetUsd, locale, 0)}
              </span>
            </div>
            <div
              className="h-[6px] w-full overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--ios-fill-tertiary)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, budgetPct)}%`,
                  backgroundColor: budgetBarColor,
                }}
              />
            </div>
          </div>
        ) : null}
      </BentoCard>

      {/* Formulario compacto de agregado multi-moneda */}
      <BentoCard variant="solid" radius="md" className="p-3">
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex items-center gap-1.5">
            <div
              className="flex shrink-0 rounded-[10px] p-0.5 text-[12px] font-bold"
              style={{ backgroundColor: 'var(--ios-fill-tertiary)' }}
            >
              {(['USD', 'VES', 'EUR'] as const).map((cur) => {
                const active = addCurrency === cur;
                return (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setAddCurrency(cur)}
                    className="cursor-pointer rounded-[8px] border-0 px-2.5 py-1.5 transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--ios-surface)',
                            color: 'var(--ios-blue)',
                          }
                        : {
                            backgroundColor: 'transparent',
                            color: 'var(--ios-label-secondary)',
                          }
                    }
                  >
                    {cur === 'USD' ? '$' : cur === 'VES' ? 'Bs' : '€'}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              inputMode="decimal"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="Precio (ej. 4,50)"
              aria-label="Precio del producto"
              className="min-w-0 flex-1 rounded-[11px] px-2.5 py-2 text-[14px] font-semibold tabular-nums outline-none"
              style={{
                backgroundColor: 'var(--ios-fill-tertiary)',
                color: 'var(--ios-label-primary)',
                border: '0.5px solid var(--ios-separator)',
              }}
            />

            <button
              type="button"
              onClick={() => setAddIva((v) => !v)}
              aria-pressed={addIva}
              className="ios-press shrink-0 cursor-pointer rounded-[10px] border-0 px-2.5 py-2 text-[11.5px] font-bold"
              style={
                addIva
                  ? {
                      backgroundColor: 'var(--ios-orange-soft)',
                      color: 'var(--ios-orange)',
                    }
                  : {
                      backgroundColor: 'var(--ios-fill-tertiary)',
                      color: 'var(--ios-label-secondary)',
                    }
              }
            >
              {addIva ? '+16% ✓' : '+IVA'}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              maxLength={32}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Nombre opcional (ej. Pollo, Queso...)"
              aria-label="Nombre opcional del producto"
              className="min-w-0 flex-1 rounded-[11px] px-2.5 py-2 text-[13.5px] outline-none"
              style={{
                backgroundColor: 'var(--ios-fill-tertiary)',
                color: 'var(--ios-label-primary)',
                border: '0.5px solid var(--ios-separator)',
              }}
            />
            <button
              type="submit"
              className="ios-press inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-[11px] border-0 px-3.5 py-2 text-[13px] font-bold text-white"
              style={{ backgroundColor: 'var(--ios-cta-bg)' }}
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>Agregar</span>
            </button>
          </div>
        </form>
      </BentoCard>

      {/* Lista de productos del carrito */}
      {items.length === 0 ? (
        <BentoCard
          variant="solid"
          radius="md"
          className="flex flex-col items-center px-5 py-7 text-center"
        >
          <div
            className="flex h-11 w-11 items-center justify-center rounded-[14px]"
            style={{
              backgroundColor: 'var(--ios-fill-tertiary)',
              color: 'var(--ios-label-secondary)',
            }}
          >
            <ShoppingCart className="h-5 w-5" strokeWidth={2} />
          </div>
          <div className="mt-2.5 text-[14.5px] font-semibold">
            Tu carrito está vacío
          </div>
          <p
            className="mt-1 text-[12.5px] leading-snug"
            style={{ color: 'var(--ios-label-secondary)' }}
          >
            Agrega precios en <strong>$</strong>, <strong>Bs</strong> o{' '}
            <strong>€</strong> mientras caminas por el supermercado para saber
            el total exacto antes de llegar a caja.
          </p>
        </BentoCard>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const ves = computeItemVes(item, bcvRate, eurRate);
            const usd = bcvRate > 0 ? ves / bcvRate : 0;
            const curBg =
              item.currency === 'EUR'
                ? 'var(--ios-indigo-soft)'
                : item.currency === 'VES'
                  ? 'var(--ios-green-soft)'
                  : 'var(--ios-blue-soft)';
            const curFg =
              item.currency === 'EUR'
                ? 'var(--ios-indigo)'
                : item.currency === 'VES'
                  ? 'var(--ios-green)'
                  : 'var(--ios-blue)';

            return (
              <BentoCard
                key={item.id}
                variant="solid"
                radius="md"
                className="px-3 py-2.5 transition-opacity"
                style={{ opacity: item.checked ? 1 : 0.48 }}
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleItem(item.id)}
                    aria-label={
                      item.checked
                        ? `Excluir ${item.name} del total`
                        : `Incluir ${item.name} en el total`
                    }
                    className="ios-press flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full"
                    style={{
                      backgroundColor: item.checked
                        ? 'var(--ios-blue)'
                        : 'transparent',
                      color: item.checked ? '#FFFFFF' : 'transparent',
                      border: `1.5px solid ${
                        item.checked
                          ? 'var(--ios-blue)'
                          : 'var(--ios-label-tertiary)'
                      }`,
                    }}
                  >
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={[
                          'truncate text-[13.5px] font-semibold',
                          item.checked ? '' : 'line-through',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {item.name}
                      </span>
                      {item.iva ? (
                        <span
                          className="shrink-0 rounded px-1 py-0.5 text-[9.5px] leading-none font-bold"
                          style={{
                            backgroundColor: 'var(--ios-orange-soft)',
                            color: 'var(--ios-orange)',
                          }}
                        >
                          +16%
                        </span>
                      ) : null}
                    </div>
                    <div
                      className="mt-0.5 flex items-center gap-1.5 text-[11px] tabular-nums"
                      style={{ color: 'var(--ios-label-secondary)' }}
                    >
                      <span
                        className="rounded px-1.5 py-0.5 font-semibold"
                        style={{ backgroundColor: curBg, color: curFg }}
                      >
                        {currencySymbol(item.currency)}
                        {formatAmount(item.unitPrice, locale, 2)}
                      </span>
                      {bcvRate > 0 ? (
                        <span>≈ ${formatAmount(usd, locale, 2)}</span>
                      ) : null}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="text-[13.5px] leading-tight font-bold tabular-nums">
                      Bs {formatAmount(ves, locale, 2)}
                    </div>
                    <div className="mt-1 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onDecrementQty(item.id)}
                        aria-label={`Restar cantidad de ${item.name}`}
                        className="ios-press flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border-0"
                        style={{
                          backgroundColor: 'var(--ios-fill-tertiary)',
                          color: 'var(--ios-label-primary)',
                        }}
                      >
                        <Minus className="h-3 w-3" strokeWidth={2.5} />
                      </button>
                      <span className="min-w-[18px] text-center text-[11.5px] font-bold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => onIncrementQty(item.id)}
                        aria-label={`Sumar cantidad de ${item.name}`}
                        className="ios-press flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border-0"
                        style={{
                          backgroundColor: 'var(--ios-fill-tertiary)',
                          color: 'var(--ios-label-primary)',
                        }}
                      >
                        <Plus className="h-3 w-3" strokeWidth={2.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        aria-label={`Eliminar ${item.name}`}
                        className="ios-press ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent"
                        style={{ color: 'var(--ios-label-tertiary)' }}
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </button>
                    </div>
                  </div>
                </div>
              </BentoCard>
            );
          })}
        </div>
      )}

      {/* Botón copiar resumen para WhatsApp */}
      {totals.activeItems.length > 0 ? (
        <button
          type="button"
          onClick={() => void handleCopyWhatsApp()}
          className="ios-press flex h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] border-0 text-[13.5px] font-semibold"
          style={
            justCopiedWa
              ? {
                  backgroundColor: 'var(--ios-green-soft)',
                  color: 'var(--ios-green)',
                }
              : {
                  backgroundColor: 'var(--ios-fill-secondary)',
                  color: 'var(--ios-label-primary)',
                }
          }
        >
          {justCopiedWa ? (
            <>
              <Check className="h-4 w-4" strokeWidth={2.5} />
              <span>Lista copiada para WhatsApp</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" strokeWidth={2.1} />
              <span>Copiar lista para WhatsApp</span>
            </>
          )}
        </button>
      ) : null}
    </IosBottomSheet>
  );
}
