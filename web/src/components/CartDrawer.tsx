import { Minus, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import type { CartItem } from '../types/models';
import { formatMoney } from '../utils/whatsapp';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  deliveryCost: number;
  currency: string;
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  deliveryCost,
  currency,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout
}: CartDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const total = subtotal + (items.length > 0 ? deliveryCost : 0);

  return (
    <div className="backdrop drawer-backdrop" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Carrito">
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #f2dfd0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: '#fff'
          }}
        >
          <h3 style={{ fontSize: '1.25rem' }}>
            Tu Pedido ({items.reduce((s, i) => s + i.quantity, 0)})
          </h3>
          <button type="button" onClick={onClose} aria-label="Cerrar carrito">
            <X size={20} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 16px', color: '#6d5c50' }}>
              <ShoppingCart size={44} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
              <p style={{ fontWeight: 600, color: '#1f1712' }}>Tu pedido está vacío</p>
              <p style={{ fontSize: '0.88rem' }}>
                Agrega platos de la carta para calcular tu total.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {items.map((item) => (
                <div
                  key={item.product.id}
                  style={{
                    background: '#fff',
                    border: '1px solid #f2dfd0',
                    borderRadius: '14px',
                    padding: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px'
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong style={{ display: 'block', fontSize: '0.92rem' }}>
                      {item.product.name}
                    </strong>
                    <span style={{ fontSize: '0.8rem', color: '#6d5c50' }}>
                      {formatMoney(item.product.price, currency)} c/u
                    </span>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginTop: '8px',
                        background: '#fff7ef',
                        border: '1px solid #f2dfd0',
                        borderRadius: '999px',
                        padding: '3px 8px'
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.product.id, -1)}
                        aria-label="Restar"
                      >
                        <Minus size={13} />
                      </button>
                      <strong style={{ fontSize: '0.84rem' }}>{item.quantity}</strong>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.product.id, 1)}
                        aria-label="Sumar"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div
                      className="font-serif"
                      style={{ fontWeight: 700, color: '#ea580c', marginBottom: '6px' }}
                    >
                      {formatMoney(item.product.price * item.quantity, currency)}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.product.id)}
                      style={{ color: '#c0392b' }}
                      aria-label="Quitar plato"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div
            style={{
              padding: '16px 20px',
              background: '#fff',
              borderTop: '1px solid #f2dfd0'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.88rem',
                marginBottom: '6px'
              }}
            >
              <span style={{ color: '#6d5c50' }}>Subtotal</span>
              <strong>{formatMoney(subtotal, currency)}</strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.88rem',
                marginBottom: '10px'
              }}
            >
              <span style={{ color: '#6d5c50' }}>Domicilio (aprox.)</span>
              <strong>{formatMoney(deliveryCost, currency)}</strong>
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderTop: '1px solid #f2dfd0',
                paddingTop: '10px',
                marginBottom: '14px'
              }}
            >
              <strong>Total estimado</strong>
              <span
                className="font-serif"
                style={{ fontSize: '1.25rem', fontWeight: 700, color: '#ea580c' }}
              >
                {formatMoney(total, currency)}
              </span>
            </div>

            <button
              type="button"
              className="btn btn-gold"
              style={{ width: '100%' }}
              onClick={onCheckout}
            >
              Finalizar pedido
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
