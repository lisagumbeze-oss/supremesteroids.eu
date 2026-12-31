import { useEffect, useState } from 'react';
import { csrfHeaders } from '@/lib/http';

export type LocaleCode = 'en' | 'de' | 'fr' | 'es' | 'nl';

export type LocaleOption = {
  code: LocaleCode;
  label: string;
  nativeName: string;
  countryCode: string;
  regionLabel: string;
  defaultTransit: string;
};

export const SUPPORTED_LOCALES: LocaleOption[] = [
  { code: 'en', label: 'EN', nativeName: 'English', countryCode: 'DE', regionLabel: 'Europe (EN)', defaultTransit: '2–4 days' },
  { code: 'de', label: 'DE', nativeName: 'Deutsch', countryCode: 'DE', regionLabel: 'Deutschland', defaultTransit: '2–4 Tage' },
  { code: 'fr', label: 'FR', nativeName: 'Français', countryCode: 'FR', regionLabel: 'France', defaultTransit: '2–4 jours' },
  { code: 'es', label: 'ES', nativeName: 'Español', countryCode: 'ES', regionLabel: 'España', defaultTransit: '3–5 días' },
  { code: 'nl', label: 'NL', nativeName: 'Nederlands', countryCode: 'NL', regionLabel: 'Nederland', defaultTransit: '1–2 dagen' },
];

export const LOCALE_DEFAULT_COUNTRY: Record<LocaleCode, string> = {
  en: 'DE',
  de: 'DE',
  fr: 'FR',
  es: 'ES',
  nl: 'NL',
};

const STORAGE_LOCALE_KEY = 'ss_locale';
const STORAGE_COUNTRY_KEY = 'ss_shipping_country';

const localeListeners = new Set<(locale: LocaleCode) => void>();
const countryListeners = new Set<(country: string) => void>();

let memoryLocale: LocaleCode | undefined;
let memoryCountry: string | undefined;

export function isSupportedLocale(value: unknown): value is LocaleCode {
  return value === 'en' || value === 'de' || value === 'fr' || value === 'es' || value === 'nl';
}

export function getLocaleOption(locale: LocaleCode): LocaleOption {
  return SUPPORTED_LOCALES.find((item) => item.code === locale) ?? SUPPORTED_LOCALES[0];
}

export function getCurrentLocale(): LocaleCode {
  if (memoryLocale) return memoryLocale;
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_LOCALE_KEY);
    if (isSupportedLocale(saved)) {
      memoryLocale = saved;
      return saved;
    }
  } catch {
    // ignore
  }
  return 'en';
}

export function getCurrentShippingCountry(): string {
  if (memoryCountry) return memoryCountry;
  if (typeof window === 'undefined') return 'DE';
  try {
    const saved = window.localStorage.getItem(STORAGE_COUNTRY_KEY);
    if (saved && /^[A-Z]{2}$/.test(saved)) {
      memoryCountry = saved;
      return saved;
    }
  } catch {
    // ignore
  }
  return LOCALE_DEFAULT_COUNTRY[getCurrentLocale()];
}

export function setLocale(
  nextLocale: LocaleCode,
  options: { syncServer?: boolean; updateCountry?: boolean } = {},
): void {
  const { syncServer = true, updateCountry = true } = options;
  memoryLocale = nextLocale;
  const pairedCountry = LOCALE_DEFAULT_COUNTRY[nextLocale];

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_LOCALE_KEY, nextLocale);
      document.documentElement.lang = nextLocale;
    } catch {
      // ignore
    }
  }
  localeListeners.forEach((fn) => fn(nextLocale));

  if (updateCountry) {
    setShippingCountry(pairedCountry, { syncServer: false });
  }

  if (syncServer && typeof window !== 'undefined') {
    void fetch('/locale', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...csrfHeaders(),
      },
      body: JSON.stringify({
        locale: nextLocale,
        shipping_country: updateCountry ? pairedCountry : undefined,
      }),
    }).catch(() => {
      // Client locale remains active
    });
  }
}

export function setShippingCountry(
  countryCode: string,
  options: { syncServer?: boolean } = {},
): void {
  const { syncServer = true } = options;
  const normalized = countryCode.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized)) return;
  memoryCountry = normalized;

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_COUNTRY_KEY, normalized);
    } catch {
      // ignore
    }
  }
  countryListeners.forEach((fn) => fn(normalized));

  if (syncServer && typeof window !== 'undefined') {
    void fetch('/locale', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...csrfHeaders(),
      },
      body: JSON.stringify({ shipping_country: normalized }),
    }).catch(() => {
      // Client preference still active
    });
  }
}

export function hydrateLocaleFromServer(serverLocale?: string | null, serverCountry?: string | null): void {
  if (typeof window !== 'undefined') {
    let hasLocalLocale = false;
    try {
      hasLocalLocale = isSupportedLocale(window.localStorage.getItem(STORAGE_LOCALE_KEY));
    } catch {
      hasLocalLocale = false;
    }
    if (!hasLocalLocale && isSupportedLocale(serverLocale)) {
      memoryLocale = serverLocale;
      try {
        window.localStorage.setItem(STORAGE_LOCALE_KEY, serverLocale);
        document.documentElement.lang = serverLocale;
      } catch {
        // ignore
      }
      localeListeners.forEach((fn) => fn(serverLocale));
    }
  } else if (isSupportedLocale(serverLocale)) {
    memoryLocale = serverLocale;
  }

  if (serverCountry && /^[A-Z]{2}$/.test(serverCountry) && !memoryCountry) {
    memoryCountry = serverCountry;
    countryListeners.forEach((fn) => fn(serverCountry));
  }
}

export function useI18n() {
  const [locale, setLocaleState] = useState<LocaleCode>(() => getCurrentLocale());
  const [shippingCountry, setCountryState] = useState<string>(() => getCurrentShippingCountry());

  useEffect(() => {
    setLocaleState(getCurrentLocale());
    setCountryState(getCurrentShippingCountry());
    const unsubLocale = (fn: (l: LocaleCode) => void) => {
      localeListeners.add(fn);
      return () => {
        localeListeners.delete(fn);
      };
    };
    const unsubCountry = (fn: (c: string) => void) => {
      countryListeners.add(fn);
      return () => {
        countryListeners.delete(fn);
      };
    };
    const a = unsubLocale(setLocaleState);
    const b = unsubCountry(setCountryState);
    return () => {
      a();
      b();
    };
  }, []);

  const t = (key: TranslationKey, vars?: Record<string, string | number>): string =>
    translate(locale, key, vars);

  return {
    locale,
    shippingCountry,
    setLocale,
    setShippingCountry,
    t,
  };
}

export function localizeCountryName(code: string, locale: LocaleCode, fallback?: string): string {
  try {
    const dn = new Intl.DisplayNames([locale], { type: 'region' });
    return dn.of(code.toUpperCase()) || fallback || code;
  } catch {
    return fallback || code;
  }
}

const EN_DICT = {
  // Chrome & Navigation
  'announcement.bar': 'Discreet EU tracked shipping · Free over €{threshold} · 20% off eligible crypto orders',
  'nav.shop': 'Shop',
  'nav.bundles': 'Bundles',
  'nav.categories': 'Categories',
  'nav.brands': 'Brands',
  'nav.guides': 'Guides',
  'nav.cryptoGuide': 'Crypto −20%',
  'nav.search': 'Search catalogue',
  'nav.returnToBasket': 'Return to basket',
  'nav.secureCheckout': 'Secure EU checkout · EUR',
  'lang.label': 'Language & EU region',

  // Hero
  'hero.eyebrow': 'PEPTIDES',
  'hero.headline': 'Peptides for every goal',
  'hero.description': 'Recovery, sleep, energy or skin: BPC-157, TB-500, MOTS-c, NAD+ and more from lab tested brands, all in stock.',
  'hero.cta': 'Shop peptides',
  'hero.withCrypto': 'with crypto',

  // Home sections
  'home.catalogueEyebrow': 'Catalogue',
  'home.curatedHeading': 'Curated selection',
  'home.tabFeatured': 'Featured',
  'home.tabNew': 'New Arrivals',
  'home.tabOffers': 'On Offer',
  'home.viewAll': 'View all',
  'home.disclaimer': 'Supreme Steroids EU supplies products for informed adult customers across the European Union. Pricing is converted from GBP reference listings at a fixed rate of 1 GBP = 1.17 EUR. Please verify local import regulations before placing an order.',

  // Shipping info section
  'shipping.eyebrow': 'Fulfilment',
  'shipping.heading': 'European delivery rates',
  'shipping.subtitle': 'Unmarked, plain packaging dispatched from our Amsterdam EU hub. Free EU Standard delivery applies automatically on orders over {threshold}.',
  'shipping.countryLabel': 'Estimate delivery to',
  'shipping.methodCol': 'Method',
  'shipping.estimateCol': 'Estimate',
  'shipping.rateCol': 'Rate (EUR)',
  'shipping.freeOver': 'Free ≥ {threshold}',
  'shipping.free': 'Free',
  'shipping.readGuide': 'Read full EU shipping & customs guide',
  'shipping.loading': 'Updating estimate…',

  // Footer
  'footer.hubNote': 'European Union Fulfilment Hub · Amsterdam, NL. All prices displayed in EUR with tracked, discreet EU dispatch.',
  'footer.paymentsNote': 'SEPA Bank Transfer & Cryptocurrency',
  'footer.colCatalogue': 'Catalogue',
  'footer.colSupport': 'Customer Support',
  'footer.colGuides': 'Guides & Standards',
  'footer.colLegal': 'Legal & Policies',
  'footer.howToPayCrypto': 'How to Pay with Crypto (20% Off)',

  // Cart drawer & page
  'cart.title': 'Your basket',
  'cart.empty': 'Your basket is empty',
  'cart.freeUnlocked': 'Free EU Standard Delivery unlocked',
  'cart.freeRemaining': 'Add {amount} more for free EU delivery',
  'cart.subtotal': 'Basket subtotal',
  'cart.totalWithCrypto': 'Total with {coin} (20% off)',
  'cart.proceedCheckout': 'Proceed to secure checkout',
  'cart.updating': 'Updating basket…',
  'cart.preparing': 'Preparing checkout…',
  'cart.continueShopping': 'Continue shopping',
  'cart.clear': 'Clear basket',
  'cart.unavailable': 'Unavailable',
  'cart.each': 'each',
  'cart.remove': 'Remove',
  'cart.addMoreForTier': 'Add {qty} more for {pct}% off',
  'cart.unlocksTier': '+{qty} more unlocks −{pct}%',

  // Crypto discount banner
  'crypto.activeTitle': '20% crypto discount active · {coin}',
  'crypto.inactiveTitle': 'Save 20% with Bitcoin, Ethereum or USDT',
  'crypto.activeDesc': 'Applied automatically to your product subtotal when paying with {symbol} ({network}).',
  'crypto.inactiveDesc': 'Select a coin below to preview your discounted total instantly.',
  'crypto.save': 'Save {amount}',
  'crypto.reset': 'Reset',
  'crypto.standardPrice': 'Standard price',
  'crypto.productSubtotal': 'Product subtotal',
  'crypto.discountLine': '20% discount ({symbol})',
  'crypto.shipping': 'Shipping',
  'crypto.totalWith': 'Total with {symbol}',
  'crypto.estimatedWith': 'Estimated with {symbol}',

  // Bundles
  'bundles.eyebrow': 'Stacks & Volume Savings',
  'bundles.heading': 'Goal-based bundles',
  'bundles.subtitle': 'Save 10% automatically on complete stacks — plus stack with 20% off at crypto checkout.',
  'bundles.allBundles': 'All bundles',
  'bundles.addBtn': 'Add bundle to basket',
  'bundles.addingBtn': 'Adding stack…',
  'bundles.addedBtn': 'Added to basket',
  'bundles.savePct': 'Save {pct}%',
  'bundles.saves': 'Saves',
  'bundles.withCrypto': 'With crypto',

  // Reviews
  'reviews.eyebrow': 'Trust & Quality',
  'reviews.heading': 'Verified Reviews & Lab Standards',
  'reviews.labStandards': 'Lab test standards',
  'reviews.allReviews': 'All reviews',
  'reviews.verifiedPurchase': 'Verified purchase',
  'reviews.countLabel': '{count} verified EU customer reviews',

  // Checkout
  'checkout.stepDetails': 'Details',
  'checkout.stepDelivery': 'Delivery',
  'checkout.stepPayment': 'Payment',
  'checkout.stepConfirmation': 'Order placed',
  'checkout.detailsTitle': 'Your details',
  'checkout.fullName': 'Full name',
  'checkout.email': 'Email',
  'checkout.phone': 'Phone',
  'checkout.phoneHelper': 'Required for delivery contact.',
  'checkout.deliveryAddress': 'Delivery address',
  'checkout.savedAddress': 'Saved address',
  'checkout.newAddress': 'New address',
  'checkout.address1': 'Address line 1',
  'checkout.address2': 'Address line 2',
  'checkout.city': 'City',
  'checkout.postcode': 'Postcode',
  'checkout.country': 'Country',
  'checkout.countryEstimateNote': 'Estimated EU shipping for {country}: {method} ({days}) · {rate}',
  'checkout.continueDelivery': 'Continue to delivery',
  'checkout.deliveryTitle': 'Delivery',
  'checkout.deliveringTo': 'Delivering to',
  'checkout.changeAddress': 'Change address',
  'checkout.shippingMethod': 'Shipping method',
  'checkout.continuePayment': 'Continue to payment',
  'checkout.paymentTitle': 'Payment',
  'checkout.review': 'Review',
  'checkout.paymentMethod': 'Payment method',
  'checkout.changeDelivery': 'Change delivery',
  'checkout.howToPay': 'How would you like to pay?',
  'checkout.placeOrder': 'Place order',
  'checkout.orderSummary': 'Order summary',
  'checkout.subtotal': 'Subtotal',
  'checkout.volumeIncluded': 'Includes volume / bundle savings',
  'checkout.savedSuffix': 'saved',
  'checkout.shipping': 'Shipping',
  'checkout.tax': 'Tax',
  'checkout.total': 'Total',
  'checkout.paymentRefNote': 'Use your order number as the payment reference unless the store provides another reference.',
  'checkout.howToPayCryptoLink': 'New to crypto? Read our step-by-step guide (MoonPay, Bitcoin.com, Coinbase) →',
} as const;

export type TranslationKey = keyof typeof EN_DICT;
type Dict = Record<TranslationKey, string>;

const DE_DICT: Dict = {
  'announcement.bar': 'Diskreter EU-Versand mit Sendungsverfolgung · Frei ab €{threshold} · 20 % Rabatt bei Krypto',
  'nav.shop': 'Shop',
  'nav.bundles': 'Bundles',
  'nav.categories': 'Kategorien',
  'nav.brands': 'Marken',
  'nav.guides': 'Ratgeber',
  'nav.cryptoGuide': 'Krypto −20%',
  'nav.search': 'Katalog durchsuchen',
  'nav.returnToBasket': 'Zurück zum Warenkorb',
  'nav.secureCheckout': 'Sicherer EU-Checkout · EUR',
  'lang.label': 'Sprache & EU-Region',

  'hero.eyebrow': 'PEPTIDE',
  'hero.headline': 'Peptide für jedes Ziel',
  'hero.description': 'Regeneration, Schlaf, Energie oder Haut: BPC-157, TB-500, MOTS-c, NAD+ und mehr von laborgeprüften Marken, sofort lieferbar.',
  'hero.cta': 'Peptide entdecken',
  'hero.withCrypto': 'mit Krypto',

  'home.catalogueEyebrow': 'Katalog',
  'home.curatedHeading': 'Ausgewähltes Sortiment',
  'home.tabFeatured': 'Empfohlen',
  'home.tabNew': 'Neuheiten',
  'home.tabOffers': 'Angebote',
  'home.viewAll': 'Alle ansehen',
  'home.disclaimer': 'Supreme Steroids EU beliefert erwachsene Kunden in der Europäischen Union. Die Preise werden zum festen Kurs von 1 GBP = 1,17 EUR umgerechnet. Bitte prüfen Sie vor der Bestellung die lokalen Einfuhrbestimmungen.',

  'shipping.eyebrow': 'Versand',
  'shipping.heading': 'Europäische Lieferkosten',
  'shipping.subtitle': 'Neutrale, unauffällige Verpackung ab unserem EU-Lager in Amsterdam. Kostenloser EU-Standardversand automatisch ab {threshold}.',
  'shipping.countryLabel': 'Lieferzeit & Kosten für',
  'shipping.methodCol': 'Versandart',
  'shipping.estimateCol': 'Lieferzeit',
  'shipping.rateCol': 'Preis (EUR)',
  'shipping.freeOver': 'Frei ≥ {threshold}',
  'shipping.free': 'Kostenlos',
  'shipping.readGuide': 'EU-Versand- und Zollleitfaden lesen',
  'shipping.loading': 'Wird berechnet…',

  'footer.hubNote': 'EU-Versandzentrum · Amsterdam, NL. Alle Preise in EUR mit verfolgtem, diskretem EU-Versand.',
  'footer.paymentsNote': 'SEPA-Überweisung & Kryptowährung',
  'footer.colCatalogue': 'Katalog',
  'footer.colSupport': 'Kundenservice',
  'footer.colGuides': 'Ratgeber & Standards',
  'footer.colLegal': 'Rechtliches',
  'footer.howToPayCrypto': 'Mit Krypto bezahlen (20 % Rabatt)',

  'cart.title': 'Ihr Warenkorb',
  'cart.empty': 'Ihr Warenkorb ist leer',
  'cart.freeUnlocked': 'Kostenloser EU-Standardversand freigeschaltet',
  'cart.freeRemaining': 'Noch {amount} für kostenlosen EU-Versand',
  'cart.subtotal': 'Zwischensumme',
  'cart.totalWithCrypto': 'Summe mit {coin} (20 % Rabatt)',
  'cart.proceedCheckout': 'Sicher zur Kasse',
  'cart.updating': 'Warenkorb wird aktualisiert…',
  'cart.preparing': 'Checkout wird vorbereitet…',
  'cart.continueShopping': 'Weiter einkaufen',
  'cart.clear': 'Warenkorb leeren',
  'cart.unavailable': 'Nicht verfügbar',
  'cart.each': 'je Stück',
  'cart.remove': 'Entfernen',
  'cart.addMoreForTier': 'Noch {qty} hinzufügen für {pct} % Rabatt',
  'cart.unlocksTier': '+{qty} weitere für −{pct} %',

  'crypto.activeTitle': '20 % Krypto-Rabatt aktiv · {coin}',
  'crypto.inactiveTitle': '20 % sparen mit Bitcoin, Ethereum oder USDT',
  'crypto.activeDesc': 'Wird automatisch vom Produktwert abgezogen bei Zahlung mit {symbol} ({network}).',
  'crypto.inactiveDesc': 'Wählen Sie eine Kryptowährung, um Ihren reduzierten Gesamtbetrag sofort zu sehen.',
  'crypto.save': '{amount} sparen',
  'crypto.reset': 'Zurücksetzen',
  'crypto.standardPrice': 'Standardpreis',
  'crypto.productSubtotal': 'Produkt-Zwischensumme',
  'crypto.discountLine': '20 % Rabatt ({symbol})',
  'crypto.shipping': 'Versand',
  'crypto.totalWith': 'Gesamt mit {symbol}',
  'crypto.estimatedWith': 'Geschätzt mit {symbol}',

  'bundles.eyebrow': 'Stacks & Mengenrabatte',
  'bundles.heading': 'Zielorientierte Bundles',
  'bundles.subtitle': 'Automatisch 10 % sparen bei kompletten Stacks — kombinierbar mit 20 % Krypto-Rabatt.',
  'bundles.allBundles': 'Alle Bundles',
  'bundles.addBtn': 'Bundle in den Warenkorb',
  'bundles.addingBtn': 'Wird hinzugefügt…',
  'bundles.addedBtn': 'Im Warenkorb',
  'bundles.savePct': '−{pct} %',
  'bundles.saves': 'Sie sparen',
  'bundles.withCrypto': 'Mit Krypto',

  'reviews.eyebrow': 'Vertrauen & Qualität',
  'reviews.heading': 'Verifizierte Bewertungen & Laborstandards',
  'reviews.labStandards': 'Labortest-Standards',
  'reviews.allReviews': 'Alle Bewertungen',
  'reviews.verifiedPurchase': 'Verifizierter Kauf',
  'reviews.countLabel': '{count} verifizierte EU-Kundenbewertungen',

  'checkout.stepDetails': 'Daten',
  'checkout.stepDelivery': 'Versand',
  'checkout.stepPayment': 'Zahlung',
  'checkout.stepConfirmation': 'Bestellt',
  'checkout.detailsTitle': 'Ihre Daten',
  'checkout.fullName': 'Vollständiger Name',
  'checkout.email': 'E-Mail',
  'checkout.phone': 'Telefon',
  'checkout.phoneHelper': 'Erforderlich für die Zustellung.',
  'checkout.deliveryAddress': 'Lieferadresse',
  'checkout.savedAddress': 'Gespeicherte Adresse',
  'checkout.newAddress': 'Neue Adresse',
  'checkout.address1': 'Adresszeile 1',
  'checkout.address2': 'Adresszeile 2',
  'checkout.city': 'Stadt',
  'checkout.postcode': 'Postleitzahl',
  'checkout.country': 'Land',
  'checkout.countryEstimateNote': 'Geschätzter EU-Versand nach {country}: {method} ({days}) · {rate}',
  'checkout.continueDelivery': 'Weiter zur Versandart',
  'checkout.deliveryTitle': 'Versand',
  'checkout.deliveringTo': 'Lieferung an',
  'checkout.changeAddress': 'Adresse ändern',
  'checkout.shippingMethod': 'Versandart',
  'checkout.continuePayment': 'Weiter zur Zahlung',
  'checkout.paymentTitle': 'Zahlung',
  'checkout.review': 'Übersicht',
  'checkout.paymentMethod': 'Zahlungsmethode',
  'checkout.changeDelivery': 'Versand ändern',
  'checkout.howToPay': 'Wie möchten Sie bezahlen?',
  'checkout.placeOrder': 'Bestellung aufgeben',
  'checkout.orderSummary': 'Bestellübersicht',
  'checkout.subtotal': 'Zwischensumme',
  'checkout.volumeIncluded': 'Inkl. Mengen- / Bundle-Rabatt',
  'checkout.savedSuffix': 'gespart',
  'checkout.shipping': 'Versand',
  'checkout.tax': 'Steuer',
  'checkout.total': 'Gesamtbetrag',
  'checkout.paymentRefNote': 'Verwenden Sie Ihre Bestellnummer als Verwendungszweck, sofern nichts anderes angegeben ist.',
  'checkout.howToPayCryptoLink': 'Neu bei Krypto? Schritt-für-Schritt-Anleitung lesen (MoonPay, Bitcoin.com, Coinbase) →',
};

const FR_DICT: Dict = {
  'announcement.bar': 'Livraison UE discrète avec suivi · Gratuite dès {threshold} € · −20 % en crypto',
  'nav.shop': 'Boutique',
  'nav.bundles': 'Packs',
  'nav.categories': 'Catégories',
  'nav.brands': 'Marques',
  'nav.guides': 'Guides',
  'nav.cryptoGuide': 'Crypto −20 %',
  'nav.search': 'Rechercher au catalogue',
  'nav.returnToBasket': 'Retour au panier',
  'nav.secureCheckout': 'Paiement sécurisé UE · EUR',
  'lang.label': 'Langue & région UE',

  'hero.eyebrow': 'PEPTIDES',
  'hero.headline': 'Des peptides pour chaque objectif',
  'hero.description': 'Récupération, sommeil, énergie ou peau : BPC-157, TB-500, MOTS-c, NAD+ et plus de marques testées en laboratoire, en stock.',
  'hero.cta': 'Voir les peptides',
  'hero.withCrypto': 'en crypto',

  'home.catalogueEyebrow': 'Catalogue',
  'home.curatedHeading': 'Sélection du moment',
  'home.tabFeatured': 'À la une',
  'home.tabNew': 'Nouveautés',
  'home.tabOffers': 'Promotions',
  'home.viewAll': 'Tout voir',
  'home.disclaimer': 'Supreme Steroids EU s’adresse aux clients adultes informés dans l’Union européenne. Les prix sont convertis au taux fixe de 1 GBP = 1,17 EUR. Veuillez vérifier la réglementation locale avant commande.',

  'shipping.eyebrow': 'Expédition',
  'shipping.heading': 'Tarifs de livraison en Europe',
  'shipping.subtitle': 'Emballage neutre et discret expédié depuis notre centre UE d’Amsterdam. Livraison standard UE gratuite automatiquement dès {threshold}.',
  'shipping.countryLabel': 'Estimer la livraison vers',
  'shipping.methodCol': 'Méthode',
  'shipping.estimateCol': 'Délai',
  'shipping.rateCol': 'Tarif (EUR)',
  'shipping.freeOver': 'Gratuite ≥ {threshold}',
  'shipping.free': 'Gratuite',
  'shipping.readGuide': 'Consulter le guide livraison & douanes UE',
  'shipping.loading': 'Calcul en cours…',

  'footer.hubNote': 'Centre logistique UE · Amsterdam, NL. Tous les prix en EUR avec livraison UE discrète et suivie.',
  'footer.paymentsNote': 'Virement SEPA & Cryptomonnaies',
  'footer.colCatalogue': 'Catalogue',
  'footer.colSupport': 'Service client',
  'footer.colGuides': 'Guides & Normes',
  'footer.colLegal': 'Mentions légales',
  'footer.howToPayCrypto': 'Comment payer en crypto (−20 %)',

  'cart.title': 'Votre panier',
  'cart.empty': 'Votre panier est vide',
  'cart.freeUnlocked': 'Livraison standard UE gratuite débloquée',
  'cart.freeRemaining': 'Ajoutez {amount} pour la livraison UE gratuite',
  'cart.subtotal': 'Sous-total',
  'cart.totalWithCrypto': 'Total avec {coin} (−20 %)',
  'cart.proceedCheckout': 'Passer à la commande',
  'cart.updating': 'Mise à jour du panier…',
  'cart.preparing': 'Préparation de la commande…',
  'cart.continueShopping': 'Continuer mes achats',
  'cart.clear': 'Vider le panier',
  'cart.unavailable': 'Indisponible',
  'cart.each': 'unité',
  'cart.remove': 'Supprimer',
  'cart.addMoreForTier': 'Ajoutez {qty} de plus pour −{pct} %',
  'cart.unlocksTier': '+{qty} débloque −{pct} %',

  'crypto.activeTitle': 'Remise crypto 20 % active · {coin}',
  'crypto.inactiveTitle': 'Économisez 20 % avec Bitcoin, Ethereum ou USDT',
  'crypto.activeDesc': 'Appliquée automatiquement sur le sous-total produits en payant par {symbol} ({network}).',
  'crypto.inactiveDesc': 'Sélectionnez une crypto ci-dessous pour afficher votre total remisé instantanément.',
  'crypto.save': 'Économisez {amount}',
  'crypto.reset': 'Réinitialiser',
  'crypto.standardPrice': 'Prix standard',
  'crypto.productSubtotal': 'Sous-total produits',
  'crypto.discountLine': 'Remise 20 % ({symbol})',
  'crypto.shipping': 'Livraison',
  'crypto.totalWith': 'Total avec {symbol}',
  'crypto.estimatedWith': 'Estimation avec {symbol}',

  'bundles.eyebrow': 'Packs & Remises volume',
  'bundles.heading': 'Packs par objectif',
  'bundles.subtitle': 'Économisez 10 % automatiquement sur chaque pack complet — cumulable avec −20 % en crypto.',
  'bundles.allBundles': 'Tous les packs',
  'bundles.addBtn': 'Ajouter le pack au panier',
  'bundles.addingBtn': 'Ajout en cours…',
  'bundles.addedBtn': 'Ajouté au panier',
  'bundles.savePct': '−{pct} %',
  'bundles.saves': 'Économie',
  'bundles.withCrypto': 'En crypto',

  'reviews.eyebrow': 'Confiance & Qualité',
  'reviews.heading': 'Avis vérifiés & normes laboratoire',
  'reviews.labStandards': 'Normes de tests labo',
  'reviews.allReviews': 'Tous les avis',
  'reviews.verifiedPurchase': 'Achat vérifié',
  'reviews.countLabel': '{count} avis clients UE vérifiés',

  'checkout.stepDetails': 'Coordonnées',
  'checkout.stepDelivery': 'Livraison',
  'checkout.stepPayment': 'Paiement',
  'checkout.stepConfirmation': 'Confirmée',
  'checkout.detailsTitle': 'Vos coordonnées',
  'checkout.fullName': 'Nom complet',
  'checkout.email': 'E-mail',
  'checkout.phone': 'Téléphone',
  'checkout.phoneHelper': 'Requis pour le contact livraison.',
  'checkout.deliveryAddress': 'Adresse de livraison',
  'checkout.savedAddress': 'Adresse enregistrée',
  'checkout.newAddress': 'Nouvelle adresse',
  'checkout.address1': 'Adresse ligne 1',
  'checkout.address2': 'Adresse ligne 2',
  'checkout.city': 'Ville',
  'checkout.postcode': 'Code postal',
  'checkout.country': 'Pays',
  'checkout.countryEstimateNote': 'Livraison UE estimée vers {country} : {method} ({days}) · {rate}',
  'checkout.continueDelivery': 'Continuer vers la livraison',
  'checkout.deliveryTitle': 'Livraison',
  'checkout.deliveringTo': 'Livraison à',
  'checkout.changeAddress': 'Modifier l’adresse',
  'checkout.shippingMethod': 'Mode de livraison',
  'checkout.continuePayment': 'Continuer vers le paiement',
  'checkout.paymentTitle': 'Paiement',
  'checkout.review': 'Récapitulatif',
  'checkout.paymentMethod': 'Mode de paiement',
  'checkout.changeDelivery': 'Modifier la livraison',
  'checkout.howToPay': 'Comment souhaitez-vous payer ?',
  'checkout.placeOrder': 'Valider la commande',
  'checkout.orderSummary': 'Résumé de la commande',
  'checkout.subtotal': 'Sous-total',
  'checkout.volumeIncluded': 'Remises volume / pack incluses',
  'checkout.savedSuffix': 'économisés',
  'checkout.shipping': 'Livraison',
  'checkout.tax': 'TVA',
  'checkout.total': 'Total',
  'checkout.paymentRefNote': 'Indiquez votre numéro de commande comme référence de paiement.',
  'checkout.howToPayCryptoLink': 'Nouveau en crypto ? Lire le guide étape par étape (MoonPay, Bitcoin.com, Coinbase) →',
};

const ES_DICT: Dict = {
  'announcement.bar': 'Envío discreto UE con seguimiento · Gratis desde {threshold} € · 20 % dto. en cripto',
  'nav.shop': 'Tienda',
  'nav.bundles': 'Packs',
  'nav.categories': 'Categorías',
  'nav.brands': 'Marcas',
  'nav.guides': 'Guías',
  'nav.cryptoGuide': 'Cripto −20%',
  'nav.search': 'Buscar en el catálogo',
  'nav.returnToBasket': 'Volver a la cesta',
  'nav.secureCheckout': 'Pago seguro UE · EUR',
  'lang.label': 'Idioma y región UE',

  'hero.eyebrow': 'PÉPTIDOS',
  'hero.headline': 'Péptidos para cada objetivo',
  'hero.description': 'Recuperación, sueño, energía o piel: BPC-157, TB-500, MOTS-c, NAD+ y más de marcas testadas en laboratorio, en stock.',
  'hero.cta': 'Ver péptidos',
  'hero.withCrypto': 'con cripto',

  'home.catalogueEyebrow': 'Catálogo',
  'home.curatedHeading': 'Selección destacada',
  'home.tabFeatured': 'Destacados',
  'home.tabNew': 'Novedades',
  'home.tabOffers': 'Ofertas',
  'home.viewAll': 'Ver todo',
  'home.disclaimer': 'Supreme Steroids EU atiende a clientes adultos informados en la Unión Europea. Precios convertidos al tipo fijo de 1 GBP = 1,17 EUR. Verifique la normativa local antes de realizar un pedido.',

  'shipping.eyebrow': 'Logística',
  'shipping.heading': 'Tarifas de envío en Europa',
  'shipping.subtitle': 'Embalaje liso y discreto desde nuestro centro UE en Ámsterdam. Envío estándar UE gratis automáticamente en pedidos superiores a {threshold}.',
  'shipping.countryLabel': 'Calcular envío a',
  'shipping.methodCol': 'Método',
  'shipping.estimateCol': 'Plazo',
  'shipping.rateCol': 'Tarifa (EUR)',
  'shipping.freeOver': 'Gratis ≥ {threshold}',
  'shipping.free': 'Gratis',
  'shipping.readGuide': 'Leer guía de envíos y aduanas UE',
  'shipping.loading': 'Calculando…',

  'footer.hubNote': 'Centro logístico UE · Ámsterdam, NL. Todos los precios en EUR con envío UE discreto y seguido.',
  'footer.paymentsNote': 'Transferencia SEPA y Criptomonedas',
  'footer.colCatalogue': 'Catálogo',
  'footer.colSupport': 'Atención al cliente',
  'footer.colGuides': 'Guías y Normas',
  'footer.colLegal': 'Legal',
  'footer.howToPayCrypto': 'Cómo pagar con cripto (20 % dto.)',

  'cart.title': 'Tu cesta',
  'cart.empty': 'Tu cesta está vacía',
  'cart.freeUnlocked': 'Envío estándar UE gratis desbloqueado',
  'cart.freeRemaining': 'Añade {amount} más para envío UE gratis',
  'cart.subtotal': 'Subtotal',
  'cart.totalWithCrypto': 'Total con {coin} (20 % dto.)',
  'cart.proceedCheckout': 'Finalizar pedido',
  'cart.updating': 'Actualizando cesta…',
  'cart.preparing': 'Preparando pago…',
  'cart.continueShopping': 'Seguir comprando',
  'cart.clear': 'Vaciar cesta',
  'cart.unavailable': 'No disponible',
  'cart.each': 'c/u',
  'cart.remove': 'Eliminar',
  'cart.addMoreForTier': 'Añade {qty} más para {pct} % dto.',
  'cart.unlocksTier': '+{qty} más desbloquea −{pct} %',

  'crypto.activeTitle': '20 % descuento cripto activo · {coin}',
  'crypto.inactiveTitle': 'Ahorra un 20 % con Bitcoin, Ethereum o USDT',
  'crypto.activeDesc': 'Aplicado automáticamente al subtotal de productos pagando con {symbol} ({network}).',
  'crypto.inactiveDesc': 'Selecciona una criptomoneda para ver al instante tu total con descuento.',
  'crypto.save': 'Ahorra {amount}',
  'crypto.reset': 'Restablecer',
  'crypto.standardPrice': 'Precio estándar',
  'crypto.productSubtotal': 'Subtotal productos',
  'crypto.discountLine': 'Descuento 20 % ({symbol})',
  'crypto.shipping': 'Envío',
  'crypto.totalWith': 'Total con {symbol}',
  'crypto.estimatedWith': 'Estimado con {symbol}',

  'bundles.eyebrow': 'Packs y descuentos por volumen',
  'bundles.heading': 'Packs por objetivo',
  'bundles.subtitle': 'Ahorra un 10 % automáticamente en packs completos — acumulable con el 20 % dto. en cripto.',
  'bundles.allBundles': 'Todos los packs',
  'bundles.addBtn': 'Añadir pack a la cesta',
  'bundles.addingBtn': 'Añadiendo…',
  'bundles.addedBtn': 'Añadido a la cesta',
  'bundles.savePct': '−{pct} %',
  'bundles.saves': 'Ahorro',
  'bundles.withCrypto': 'Con cripto',

  'reviews.eyebrow': 'Confianza y Calidad',
  'reviews.heading': 'Reseñas verificadas y estándares lab',
  'reviews.labStandards': 'Estándares de laboratorio',
  'reviews.allReviews': 'Todas las reseñas',
  'reviews.verifiedPurchase': 'Compra verificada',
  'reviews.countLabel': '{count} reseñas verificadas en la UE',

  'checkout.stepDetails': 'Datos',
  'checkout.stepDelivery': 'Envío',
  'checkout.stepPayment': 'Pago',
  'checkout.stepConfirmation': 'Confirmado',
  'checkout.detailsTitle': 'Tus datos',
  'checkout.fullName': 'Nombre completo',
  'checkout.email': 'Correo electrónico',
  'checkout.phone': 'Teléfono',
  'checkout.phoneHelper': 'Necesario para la entrega.',
  'checkout.deliveryAddress': 'Dirección de envío',
  'checkout.savedAddress': 'Dirección guardada',
  'checkout.newAddress': 'Nueva dirección',
  'checkout.address1': 'Dirección línea 1',
  'checkout.address2': 'Dirección línea 2',
  'checkout.city': 'Ciudad',
  'checkout.postcode': 'Código postal',
  'checkout.country': 'País',
  'checkout.countryEstimateNote': 'Envío UE estimado a {country}: {method} ({days}) · {rate}',
  'checkout.continueDelivery': 'Continuar al envío',
  'checkout.deliveryTitle': 'Envío',
  'checkout.deliveringTo': 'Enviar a',
  'checkout.changeAddress': 'Cambiar dirección',
  'checkout.shippingMethod': 'Método de envío',
  'checkout.continuePayment': 'Continuar al pago',
  'checkout.paymentTitle': 'Pago',
  'checkout.review': 'Revisión',
  'checkout.paymentMethod': 'Método de pago',
  'checkout.changeDelivery': 'Cambiar envío',
  'checkout.howToPay': '¿Cómo deseas pagar?',
  'checkout.placeOrder': 'Realizar pedido',
  'checkout.orderSummary': 'Resumen del pedido',
  'checkout.subtotal': 'Subtotal',
  'checkout.volumeIncluded': 'Incluye ahorro volumen / pack',
  'checkout.savedSuffix': 'ahorrados',
  'checkout.shipping': 'Envío',
  'checkout.tax': 'Impuestos',
  'checkout.total': 'Total',
  'checkout.paymentRefNote': 'Usa tu número de pedido como referencia de pago salvo que se indique otra.',
  'checkout.howToPayCryptoLink': '¿Nuevo en cripto? Lee nuestra guía paso a paso (MoonPay, Bitcoin.com, Coinbase) →',
};

const NL_DICT: Dict = {
  'announcement.bar': 'Discrete EU-verzending met track & trace · Gratis vanaf €{threshold} · 20% korting met crypto',
  'nav.shop': 'Shop',
  'nav.bundles': 'Bundels',
  'nav.categories': 'Categorieën',
  'nav.brands': 'Merken',
  'nav.guides': 'Gidsen',
  'nav.cryptoGuide': 'Crypto −20%',
  'nav.search': 'Zoek in catalogus',
  'nav.returnToBasket': 'Terug naar winkelmand',
  'nav.secureCheckout': 'Veilige EU-checkout · EUR',
  'lang.label': 'Taal & EU-regio',

  'hero.eyebrow': 'PEPTIDEN',
  'hero.headline': 'Peptiden voor elk doel',
  'hero.description': 'Herstel, slaap, energie of huid: BPC-157, TB-500, MOTS-c, NAD+ en meer van lab-geteste merken, direct op voorraad.',
  'hero.cta': 'Bekijk peptiden',
  'hero.withCrypto': 'met crypto',

  'home.catalogueEyebrow': 'Catalogus',
  'home.curatedHeading': 'Geselecteerd aanbod',
  'home.tabFeatured': 'Uitgelicht',
  'home.tabNew': 'Nieuw binnen',
  'home.tabOffers': 'Aanbiedingen',
  'home.viewAll': 'Alles bekijken',
  'home.disclaimer': 'Supreme Steroids EU levert aan volwassen klanten binnen de Europese Unie. Prijzen zijn omgerekend tegen een vaste koers van 1 GBP = 1,17 EUR. Controleer vooraf de lokale invoerregels.',

  'shipping.eyebrow': 'Verzending',
  'shipping.heading': 'Europese verzendtarieven',
  'shipping.subtitle': 'Onopvallende, neutrale verpakking verzonden vanuit ons EU-hub in Amsterdam. Gratis EU-standaardverzending automatisch vanaf {threshold}.',
  'shipping.countryLabel': 'Bezorging schatten voor',
  'shipping.methodCol': 'Methode',
  'shipping.estimateCol': 'Levertijd',
  'shipping.rateCol': 'Tarief (EUR)',
  'shipping.freeOver': 'Gratis ≥ {threshold}',
  'shipping.free': 'Gratis',
  'shipping.readGuide': 'Lees volledige EU-verzendgids',
  'shipping.loading': 'Berekenen…',

  'footer.hubNote': 'EU-distributiecentrum · Amsterdam, NL. Alle prijzen in EUR met discrete, traceerbare EU-verzending.',
  'footer.paymentsNote': 'SEPA-overboeking & Cryptovaluta',
  'footer.colCatalogue': 'Catalogus',
  'footer.colSupport': 'Klantenservice',
  'footer.colGuides': 'Gidsen & Normen',
  'footer.colLegal': 'Juridisch',
  'footer.howToPayCrypto': 'Betalen met crypto (20% korting)',

  'cart.title': 'Uw winkelmand',
  'cart.empty': 'Uw winkelmand is leeg',
  'cart.freeUnlocked': 'Gratis EU-standaardverzending ontgrendeld',
  'cart.freeRemaining': 'Nog {amount} voor gratis EU-verzending',
  'cart.subtotal': 'Subtotaal',
  'cart.totalWithCrypto': 'Totaal met {coin} (20% korting)',
  'cart.proceedCheckout': 'Veilig afrekenen',
  'cart.updating': 'Winkelmand bijwerken…',
  'cart.preparing': 'Checkout voorbereiden…',
  'cart.continueShopping': 'Verder winkelen',
  'cart.clear': 'Mand leegmaken',
  'cart.unavailable': 'Niet beschikbaar',
  'cart.each': 'per stuk',
  'cart.remove': 'Verwijderen',
  'cart.addMoreForTier': 'Voeg er {qty} toe voor {pct}% korting',
  'cart.unlocksTier': '+{qty} extra geeft −{pct}%',

  'crypto.activeTitle': '20% crypto-korting actief · {coin}',
  'crypto.inactiveTitle': 'Bespaar 20% met Bitcoin, Ethereum of USDT',
  'crypto.activeDesc': 'Automatisch toegepast op het productsubtotaal bij betaling met {symbol} ({network}).',
  'crypto.inactiveDesc': 'Kies hieronder een munt om direct uw voordeligere totaal te zien.',
  'crypto.save': 'Bespaar {amount}',
  'crypto.reset': 'Resetten',
  'crypto.standardPrice': 'Standaardprijs',
  'crypto.productSubtotal': 'Productsubtotaal',
  'crypto.discountLine': '20% korting ({symbol})',
  'crypto.shipping': 'Verzending',
  'crypto.totalWith': 'Totaal met {symbol}',
  'crypto.estimatedWith': 'Geschat met {symbol}',

  'bundles.eyebrow': 'Bundels & Volumekorting',
  'bundles.heading': 'Doelgerichte bundels',
  'bundles.subtitle': 'Automatisch 10% korting op complete stacks — stapelbaar met 20% crypto-korting.',
  'bundles.allBundles': 'Alle bundels',
  'bundles.addBtn': 'Bundel in winkelmand',
  'bundles.addingBtn': 'Toevoegen…',
  'bundles.addedBtn': 'Toegevoegd',
  'bundles.savePct': '−{pct}%',
  'bundles.saves': 'Bespaart',
  'bundles.withCrypto': 'Met crypto',

  'reviews.eyebrow': 'Vertrouwen & Kwaliteit',
  'reviews.heading': 'Geverifieerde reviews & labstandaarden',
  'reviews.labStandards': 'Labtest-standaarden',
  'reviews.allReviews': 'Alle reviews',
  'reviews.verifiedPurchase': 'Geverifieerde aankoop',
  'reviews.countLabel': '{count} geverifieerde EU-reviews',

  'checkout.stepDetails': 'Gegevens',
  'checkout.stepDelivery': 'Bezorging',
  'checkout.stepPayment': 'Betaling',
  'checkout.stepConfirmation': 'Geplaatst',
  'checkout.detailsTitle': 'Uw gegevens',
  'checkout.fullName': 'Volledige naam',
  'checkout.email': 'E-mail',
  'checkout.phone': 'Telefoonnummer',
  'checkout.phoneHelper': 'Vereist voor bezorgcontact.',
  'checkout.deliveryAddress': 'Bezorgadres',
  'checkout.savedAddress': 'Opgeslagen adres',
  'checkout.newAddress': 'Nieuw adres',
  'checkout.address1': 'Adresregel 1',
  'checkout.address2': 'Adresregel 2',
  'checkout.city': 'Stad',
  'checkout.postcode': 'Postcode',
  'checkout.country': 'Land',
  'checkout.countryEstimateNote': 'Geschatte EU-verzending naar {country}: {method} ({days}) · {rate}',
  'checkout.continueDelivery': 'Verder naar bezorging',
  'checkout.deliveryTitle': 'Bezorging',
  'checkout.deliveringTo': 'Bezorgen op',
  'checkout.changeAddress': 'Adres wijzigen',
  'checkout.shippingMethod': 'Verzendmethode',
  'checkout.continuePayment': 'Verder naar betaling',
  'checkout.paymentTitle': 'Betaling',
  'checkout.review': 'Overzicht',
  'checkout.paymentMethod': 'Betaalmethode',
  'checkout.changeDelivery': 'Bezorging wijzigen',
  'checkout.howToPay': 'Hoe wilt u betalen?',
  'checkout.placeOrder': 'Bestelling plaatsen',
  'checkout.orderSummary': 'Besteloverzicht',
  'checkout.subtotal': 'Subtotaal',
  'checkout.volumeIncluded': 'Incl. volume- / bundelkorting',
  'checkout.savedSuffix': 'bespaard',
  'checkout.shipping': 'Verzending',
  'checkout.tax': 'BTW',
  'checkout.total': 'Totaal',
  'checkout.paymentRefNote': 'Gebruik uw bestelnummer als betalingskenmerk tenzij anders vermeld.',
  'checkout.howToPayCryptoLink': 'Nieuw met crypto? Lees ons stappenplan (MoonPay, Bitcoin.com, Coinbase) →',
};

const DICTS: Record<LocaleCode, Dict> = {
  en: EN_DICT,
  de: DE_DICT,
  fr: FR_DICT,
  es: ES_DICT,
  nl: NL_DICT,
};

export function translate(
  locale: LocaleCode,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const raw = DICTS[locale]?.[key] ?? EN_DICT[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, token: string) =>
    vars[token] !== undefined ? String(vars[token]) : `{${token}}`,
  );
}
