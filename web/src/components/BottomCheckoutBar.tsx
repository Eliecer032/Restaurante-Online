import { ArrowRight, ShoppingBag } from 'lucide-react';
import { formatMoney } from '../utils/whatsapp';

interface BottomCheckoutBarProps {
  itemCount: number;
  totalAmount: number;
  currency: string;
  onOpenCart: () => void;
  onCheckout: () => void;
}

export function BottomCheckoutBar({
  itemCount,
  totalAmount,
  currency,
  onOpenCart,
  onCheckout
}: BottomCheckoutBarProps) {
  const hasItems = itemCount > 0;

  return (
    <div className="bottom-app-bar" role="region" aria-label="Resumen del carrito">
      <div className="bottom-app-bar-inner">
        <button type="button" className="bottom-bar-summary" onClick={onOpenCart}>
          <ShoppingBag size={22} color={hasItems ? '#ffffff' : '#ffedd5'} />
          <div>
            <span className="bottom-bar-label">
              {hasItems
                ? `Total acumulado · ${itemCount} ${itemCount === 1 ? 'plato' : 'platos'}`
                : 'Tu carrito está vacío'}
            </span>
            <span className="bottom-bar-total">{formatMoney(totalAmount, currency)}</span>
          </div>
        </button>

        <button
          type="button"
          className="btn btn-gold"
          disabled={!hasItems}
          onClick={onCheckout}
        >
          <span>Checkout</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
