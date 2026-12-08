import { useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpDown, Check, ChevronDown, Copy, Delete } from 'lucide-react';
import type { NumberLocale } from '../../types/currency';
import { getSeparators } from '../../utils/converter';

export interface NumericKeypadProps {
  locale?: NumberLocale;
  swapCount: number;
  swapLabel: string;
  primaryCopyLabel?: string;
  justCopiedPrimary: boolean;
  canCopyPrimary: boolean;
  expanded?: boolean;
  collapsible?: boolean;
  onDismiss?: () => void;
  onDigit: (digit: string) => void;
  onDoubleZero: () => void;
  onDecimal: () => void;
  onBackspace: () => void;
  onClear: () => void;
  onSwap: () => void;
  onCopyPrimary: () => void;
}

export function NumericKeypad({
  locale = 'es-VE',
  swapCount,
  swapLabel,
  primaryCopyLabel,
  justCopiedPrimary,
  canCopyPrimary,
  expanded = false,
  collapsible = false,
  onDismiss,
  onDigit,
  onDoubleZero,
  onDecimal,
  onBackspace,
  onClear,
  onSwap,
  onCopyPrimary,
}: NumericKeypadProps) {
  const shouldReduceMotion = useReducedMotion();
  const { decimal } = getSeparators(locale);

  const KEY_BASE = expanded
    ? 'flex h-full min-h-[42px] max-h-[68px] w-full cursor-pointer items-center justify-center rounded-[13px] text-[clamp(19px,2.6dvh,23px)] font-semibold tabular-nums select-none'
    : 'flex h-[clamp(42px,5.7dvh,50px)] w-full cursor-pointer items-center justify-center rounded-[13px] text-[clamp(19px,2.4dvh,21px)] font-semibold tabular-nums select-none';

  // Mantener presionado Borrar (420ms) limpia todo el monto
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleBackspaceDown = () => {
    longPressTriggeredRef.current = false;
    cancelLongPress();
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      onClear();
    }, 420);
  };

  const handleBackspaceClick = () => {
    cancelLongPress();
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    onBackspace();
  };

  const ctaText = justCopiedPrimary
    ? 'Copiado'
    : primaryCopyLabel
      ? `Copiar ${primaryCopyLabel}`
      : 'Copiar resultado';

  const grid = (
    <div
      className={[
        'grid grid-cols-4 gap-1.5',
        expanded ? 'min-h-0 flex-1 grid-rows-4' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Fila 1: 1 2 3 ⌫ */}
      {(['1', '2', '3'] as const).map((digit) => (
        <button
          key={digit}
          type="button"
          onClick={() => onDigit(digit)}
          className={`${KEY_BASE} ios-key`}
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        onPointerDown={handleBackspaceDown}
        onPointerUp={cancelLongPress}
        onPointerLeave={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onClick={handleBackspaceClick}
        aria-label="Borrar dígito (mantén presionado para limpiar)"
        title="Borrar (mantén para limpiar)"
        className={`${KEY_BASE} ios-key-secondary`}
      >
        <Delete className="h-[19px] w-[19px]" strokeWidth={2.1} />
      </button>

      {/* Fila 2: 4 5 6 C */}
      {(['4', '5', '6'] as const).map((digit) => (
        <button
          key={digit}
          type="button"
          onClick={() => onDigit(digit)}
          className={`${KEY_BASE} ios-key`}
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        onClick={onClear}
        aria-label="Limpiar monto"
        title="Limpiar"
        className={`${KEY_BASE} ios-key-secondary text-[17px] font-bold`}
        style={{ color: 'var(--ios-orange)' }}
      >
        C
      </button>

      {/* Fila 3: 7 8 9 ⇄ */}
      {(['7', '8', '9'] as const).map((digit) => (
        <button
          key={digit}
          type="button"
          onClick={() => onDigit(digit)}
          className={`${KEY_BASE} ios-key`}
        >
          {digit}
        </button>
      ))}
      <button
        type="button"
        onClick={onSwap}
        aria-label={`Intercambiar moneda (${swapLabel})`}
        title={`Intercambiar (${swapLabel})`}
        className={`${KEY_BASE} ios-key-secondary`}
        style={{ color: 'var(--ios-blue)' }}
      >
        <motion.span
          animate={{ rotate: shouldReduceMotion ? 0 : swapCount * 180 }}
          transition={
            shouldReduceMotion
              ? { duration: 0 }
              : { type: 'spring', duration: 0.36, bounce: 0.14 }
          }
          className="inline-flex items-center justify-center"
        >
          <ArrowUpDown className="h-[18px] w-[18px]" strokeWidth={2.2} />
        </motion.span>
      </button>

      {/* Fila 4: , 0 00 Listo */}
      <button
        type="button"
        onClick={onDecimal}
        aria-label="Separador decimal"
        className={`${KEY_BASE} ios-key`}
      >
        {decimal}
      </button>
      <button
        type="button"
        onClick={() => onDigit('0')}
        className={`${KEY_BASE} ios-key`}
      >
        0
      </button>
      <button
        type="button"
        onClick={onDoubleZero}
        aria-label="Agregar doble cero"
        className={`${KEY_BASE} ios-key text-[17px]`}
      >
        00
      </button>
      {collapsible && onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Finalizar edición de monto"
          className={`${KEY_BASE} ios-key-secondary text-[13.5px] font-bold`}
          style={{ color: 'var(--ios-blue)' }}
        >
          Listo
        </button>
      ) : (
        <button
          type="button"
          onClick={onClear}
          aria-label="Restablecer monto"
          className={`${KEY_BASE} ios-key-secondary text-[13px] font-semibold`}
          style={{ color: 'var(--ios-label-secondary)' }}
        >
          AC
        </button>
      )}
    </div>
  );

  const bottomActionRow = (
    <div className="flex shrink-0 items-center gap-2">
      {collapsible && onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Ocultar teclado"
          title="Ocultar teclado"
          className="ios-press flex h-[46px] w-[46px] shrink-0 cursor-pointer items-center justify-center rounded-[14px] border-0"
          style={{
            backgroundColor: 'var(--ios-fill-secondary)',
            color: 'var(--ios-label-secondary)',
          }}
        >
          <ChevronDown className="h-[22px] w-[22px]" strokeWidth={2.3} />
        </button>
      ) : null}

      <button
        type="button"
        onClick={onCopyPrimary}
        disabled={!canCopyPrimary}
        aria-label={`Copiar conversión principal (${primaryCopyLabel ?? ''})`}
        title="Copiar monto convertido"
        className="ios-key-primary flex h-[46px] min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[14px] px-3 text-[14.5px] font-bold tracking-tight tabular-nums disabled:opacity-45"
        style={
          justCopiedPrimary
            ? { backgroundColor: 'var(--ios-green-dot)' }
            : undefined
        }
      >
        {justCopiedPrimary ? (
          <Check className="h-[18px] w-[18px] shrink-0" strokeWidth={2.6} />
        ) : (
          <Copy className="h-[17px] w-[17px] shrink-0" strokeWidth={2.2} />
        )}
        <span className="truncate">{ctaText}</span>
      </button>
    </div>
  );

  if (!collapsible) {
    return (
      <section
        aria-label="Teclado numérico"
        className={
          expanded
            ? 'flex min-h-0 flex-1 flex-col gap-2 pt-0.5'
            : 'flex flex-col gap-2 pt-0.5'
        }
      >
        {grid}
        {bottomActionRow}
      </section>
    );
  }

  return (
    <motion.section
      aria-label="Teclado numérico"
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 28 }}
      animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 28 }}
      transition={
        shouldReduceMotion
          ? { duration: 0.14 }
          : { type: 'spring', duration: 0.3, bounce: 0.04 }
      }
      className="ios-glass-elevated flex shrink-0 flex-col gap-2 rounded-[22px] p-2.5"
    >
      {grid}
      {bottomActionRow}
    </motion.section>
  );
}
