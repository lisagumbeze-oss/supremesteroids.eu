import { useEffect, useState } from 'react';
import { csrfHeaders } from '@/lib/http';

export type CryptoCoinCode = 'BTC' | 'ETH' | 'USDT_TRC20';

export type CryptoCoinOption = {
  code: CryptoCoinCode;
  symbol: string;
  name: string;
  network: string;
};

export const CRYPTO_DISCOUNT_RATE = 0.2;

export const CRYPTO_COINS: CryptoCoinOption[] = [
  { code: 'BTC', symbol: 'BTC', name: 'Bitcoin', network: 'Bitcoin Network' },
  { code: 'ETH', symbol: 'ETH', name: 'Ethereum', network: 'ERC-20' },
  { code: 'USDT_TRC20', symbol: 'USDT', name: 'Tether USDT', network: 'TRC-20' },
];

const STORAGE_KEY = 'ss_selected_crypto_coin';
const listeners = new Set<(coin: CryptoCoinCode | null) => void>();

let memoryCoin: CryptoCoinCode | null | undefined;

export function isValidCryptoCoin(value: unknown): value is CryptoCoinCode {
  return value === 'BTC' || value === 'ETH' || value === 'USDT_TRC20';
}

export function getCryptoCoinMeta(code: CryptoCoinCode | null | undefined): CryptoCoinOption | null {
  if (!code) {
    return null;
  }
  return CRYPTO_COINS.find((coin) => coin.code === code) ?? null;
}

export function getCryptoPreference(): CryptoCoinCode | null {
  if (memoryCoin !== undefined) {
    return memoryCoin;
  }
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    memoryCoin = isValidCryptoCoin(saved) ? saved : null;
  } catch {
    memoryCoin = null;
  }
  return memoryCoin;
}

export function setCryptoPreference(
  coin: CryptoCoinCode | null,
  options: { syncServer?: boolean } = {},
): void {
  const { syncServer = true } = options;
  memoryCoin = coin;
  if (typeof window !== 'undefined') {
    try {
      if (coin) {
        window.localStorage.setItem(STORAGE_KEY, coin);
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or privacy-mode failures.
    }
  }
  listeners.forEach((listener) => listener(coin));

  if (syncServer && typeof window !== 'undefined') {
    void fetch('/checkout/payment-preference', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...csrfHeaders(),
      },
      body: JSON.stringify({ coin }),
    }).catch(() => {
      // Preference still applies locally in the UI and can be chosen on payment step.
    });
  }
}

export function subscribeCryptoPreference(listener: (coin: CryptoCoinCode | null) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCryptoPreference(): [
  CryptoCoinCode | null,
  (coin: CryptoCoinCode | null, options?: { syncServer?: boolean }) => void,
] {
  const [coin, setCoin] = useState<CryptoCoinCode | null>(() => getCryptoPreference());

  useEffect(() => {
    setCoin(getCryptoPreference());
    return subscribeCryptoPreference(setCoin);
  }, []);

  return [coin, setCryptoPreference];
}

export function calculateCryptoDiscount(subtotal: number): {
  subtotal: number;
  discount: number;
  discountedSubtotal: number;
} {
  const safeSubtotal = Number.isFinite(subtotal) && subtotal > 0 ? Math.round(subtotal * 100) / 100 : 0;
  const discount = Math.round(safeSubtotal * CRYPTO_DISCOUNT_RATE * 100) / 100;
  const discountedSubtotal = Math.max(0, Math.round((safeSubtotal - discount) * 100) / 100);
  return {
    subtotal: safeSubtotal,
    discount,
    discountedSubtotal,
  };
}
