import type { LocaleCode } from '@/lib/i18n';

export type ProviderKey = 'moonpay' | 'bitcoincom' | 'coinbase';

export interface CryptoProviderGuide {
  id: ProviderKey;
  optionLabel: string;
  name: string;
  tagline: string;
  url: string;
  urlLabel: string;
  bestFor: string;
  steps: string[];
}

export interface HowToPayCryptoCopy {
  seoTitle: string;
  seoDescription: string;
  heroBadge: string;
  heroTitle: string;
  heroIntroPrefix: string;
  heroIntroCoins: string;
  heroIntroMid: string;
  heroIntroBrand: string;
  heroIntroMid2: string;
  heroIntroDiscount: string;
  heroIntroSuffix: string;
  shopCta: string;
  whatsappCta: string;
  telegramCta: string;
  chooseProviderEyebrow: string;
  viewingInstructions: string;
  viewGuide: string;
  stepByStepSuffix: string;
  howToPayWith: string;
  finalStepEyebrow: string;
  finalStepTitle: string;
  finalStepBodyPrefix: string;
  finalStepCompletedWord: string;
  finalStepBodyMid: string;
  finalStepBodySuffix: string;
  sendWhatsApp: string;
  sendTelegram: string;
  emailScreenshot: string;
  emailSubject: string;
  trust1: string;
  trust2: string;
  trust3: string;
  providers: CryptoProviderGuide[];
}

const EN_COPY: HowToPayCryptoCopy = {
  seoTitle: 'How to Buy & Pay with Crypto (Save 20%) | Supreme Steroids EU',
  seoDescription:
    'Step-by-step guide to buying and paying with Bitcoin (BTC), Ethereum (ETH), or Tether USDT (TRC-20) on Supreme Steroids EU using MoonPay, buy.bitcoin.com, or Coinbase and saving 20% automatically.',
  heroBadge: 'Automatic 20% OFF · No Coupon Code Needed',
  heroTitle: 'How to Buy & Pay with Crypto (Save 20%)',
  heroIntroPrefix: 'Paying with Cryptocurrency (',
  heroIntroCoins: 'BTC / ETH / USDT TRC-20',
  heroIntroMid: ') on ',
  heroIntroBrand: 'Supreme Steroids EU',
  heroIntroMid2: ' automatically deducts ',
  heroIntroDiscount: '20% off your product subtotal',
  heroIntroSuffix:
    ' at checkout in EUR. Don’t have crypto yet? Follow one of our 3 easy step-by-step payment options below.',
  shopCta: 'Shop & Save 20%',
  whatsappCta: 'Need Help? Chat on WhatsApp',
  telegramCta: 'Chat on Telegram',
  chooseProviderEyebrow: 'Payment Instructions — Choose Your Provider',
  viewingInstructions: 'Viewing Instructions',
  viewGuide: 'View Step-by-Step Guide →',
  stepByStepSuffix: 'Step-by-Step',
  howToPayWith: 'How to Pay with',
  finalStepEyebrow: 'Important Final Step',
  finalStepTitle: 'Send Your Screenshot Once “Completed”',
  finalStepBodyPrefix:
    'After payment is made, submit your transaction hash on your order confirmation page or send us a screenshot once the status shows ',
  finalStepCompletedWord: '“Completed”',
  finalStepBodyMid: ' along with your order reference (',
  finalStepBodySuffix:
    ') via WhatsApp, Telegram, or email ({email}) for priority verification and fast EU dispatch.',
  sendWhatsApp: 'Send via WhatsApp',
  sendTelegram: 'Send via Telegram',
  emailScreenshot: 'Email Screenshot',
  emailSubject: 'Crypto Payment Screenshot — Supreme Steroids EU',
  trust1: 'Automatic 20% OFF Crypto Orders',
  trust2: 'BTC · ETH (ERC-20) · USDT (TRC-20) Accepted',
  trust3: 'Discreet Tracked EU Dispatch on Confirmation',
  providers: [
    {
      id: 'moonpay',
      optionLabel: 'Option #1',
      name: 'MoonPay',
      tagline: 'Fast card, Apple Pay & SEPA bank-to-crypto checkout in minutes.',
      url: 'https://www.moonpay.com/buy',
      urlLabel: 'Open MoonPay.com',
      bestFor: 'Fastest for first-time buyers',
      steps: [
        'Place your order on supremesteroids.eu/checkout and select Cryptocurrency to automatically receive 20% OFF.',
        'Copy the exact EUR order total and the Supreme Steroids EU wallet address shown on your confirmation screen or order confirmation email.',
        'Visit MoonPay.com, select Bitcoin (BTC), Ethereum (ETH), or Tether (USDT TRC-20), and enter your discounted order total in EUR.',
        'Paste our Supreme Steroids EU wallet address as the destination wallet (double-check every character and network).',
        'Complete quick verification and pay with your debit/credit card, Apple Pay, or SEPA bank transfer.',
        'Once MoonPay shows the status as "Completed", take a screenshot and send it to us (or submit your TX hash on your order page) with your order reference.',
      ],
    },
    {
      id: 'bitcoincom',
      optionLabel: 'Option #2',
      name: 'buy.bitcoin.com',
      tagline: 'Simple direct Bitcoin & crypto purchases sent straight to our wallet.',
      url: 'https://buy.bitcoin.com/',
      urlLabel: 'Open buy.bitcoin.com',
      bestFor: 'Direct BTC / ETH transfers',
      steps: [
        'Complete checkout on supremesteroids.eu selecting Cryptocurrency (20% discount applied automatically).',
        'Note your unique order reference (SS-...) and copy our receiving wallet address from your order confirmation screen or email.',
        'Go to buy.bitcoin.com, choose your cryptocurrency (e.g. BTC or ETH), and enter your discounted EUR order total.',
        'Enter our Supreme Steroids EU wallet address as the receiving address.',
        'Follow the on-screen payment prompts to confirm your purchase.',
        'When the transaction status shows "Completed", send us a screenshot along with your order number or submit the transaction hash on your order page.',
      ],
    },
    {
      id: 'coinbase',
      optionLabel: 'Option #3',
      name: 'Coinbase.com',
      tagline: 'Trusted EU exchange for instant EUR crypto purchases and wallet transfers.',
      url: 'https://www.coinbase.com/',
      urlLabel: 'Open Coinbase.com',
      bestFor: 'Existing crypto wallet users',
      steps: [
        'Place your order on supremesteroids.eu/checkout and select Cryptocurrency to lock in your automatic 20% OFF.',
        'Sign in to your Coinbase account (or create one) and purchase BTC, ETH, or USDT for your discounted EUR order amount.',
        'Select "Send & Receive" → "Send" in Coinbase.',
        'Paste the exact Supreme Steroids EU wallet address shown for your order and confirm the send amount and network.',
        'Review the network fee and click "Send Now" to broadcast the transaction.',
        'Take a screenshot once the transfer is marked "Completed" and share it with us via WhatsApp, Telegram, or email — or paste the TX hash on your order page.',
      ],
    },
  ],
};

const DE_COPY: HowToPayCryptoCopy = {
  seoTitle: 'Mit Krypto kaufen & bezahlen (20% sparen) | Supreme Steroids EU',
  seoDescription:
    'Schritt-für-Schritt-Anleitung zum Kauf und zur Bezahlung mit Bitcoin (BTC), Ethereum (ETH) oder Tether USDT (TRC-20) bei Supreme Steroids EU über MoonPay, buy.bitcoin.com oder Coinbase — automatisch 20% Rabatt.',
  heroBadge: 'Automatisch 20% RABATT · Kein Gutscheincode nötig',
  heroTitle: 'Mit Krypto kaufen & bezahlen (20% sparen)',
  heroIntroPrefix: 'Bei Zahlung mit Kryptowährung (',
  heroIntroCoins: 'BTC / ETH / USDT TRC-20',
  heroIntroMid: ') bei ',
  heroIntroBrand: 'Supreme Steroids EU',
  heroIntroMid2: ' werden automatisch ',
  heroIntroDiscount: '20% vom Produktzwischensumme abgezogen',
  heroIntroSuffix:
    ' — direkt im EUR-Checkout. Noch keine Kryptowährung? Nutzen Sie eine unserer 3 einfachen Schritt-für-Schritt-Optionen unten.',
  shopCta: 'Shoppen & 20% sparen',
  whatsappCta: 'Hilfe? WhatsApp-Chat',
  telegramCta: 'Telegram-Chat',
  chooseProviderEyebrow: 'Zahlungsanleitung — Anbieter auswählen',
  viewingInstructions: 'Anleitung aktiv',
  viewGuide: 'Schritt-für-Schritt ansehen →',
  stepByStepSuffix: 'Schritt für Schritt',
  howToPayWith: 'Bezahlen mit',
  finalStepEyebrow: 'Wichtiger letzter Schritt',
  finalStepTitle: 'Screenshot senden, sobald „Abgeschlossen“ angezeigt wird',
  finalStepBodyPrefix:
    'Reichen Sie nach der Zahlung Ihren Transaktions-Hash auf Ihrer Bestellbestätigungsseite ein oder senden Sie uns einen Screenshot, sobald der Status ',
  finalStepCompletedWord: '„Abgeschlossen“',
  finalStepBodyMid: ' anzeigt, zusammen mit Ihrer Bestellnummer (',
  finalStepBodySuffix:
    ') per WhatsApp, Telegram oder E-Mail ({email}) für schnelle Prüfung und EU-Versand.',
  sendWhatsApp: 'Per WhatsApp senden',
  sendTelegram: 'Per Telegram senden',
  emailScreenshot: 'Per E-Mail senden',
  emailSubject: 'Krypto-Zahlungsnachweis — Supreme Steroids EU',
  trust1: 'Automatisch 20% Rabatt auf Krypto-Bestellungen',
  trust2: 'BTC · ETH (ERC-20) · USDT (TRC-20) akzeptiert',
  trust3: 'Diskreter EU-Versand mit Tracking nach Bestätigung',
  providers: [
    {
      id: 'moonpay',
      optionLabel: 'Option #1',
      name: 'MoonPay',
      tagline: 'Schneller Kauf per Karte, Apple Pay oder SEPA-Überweisung in wenigen Minuten.',
      url: 'https://www.moonpay.com/buy',
      urlLabel: 'MoonPay.com öffnen',
      bestFor: 'Am schnellsten für Einsteiger',
      steps: [
        'Bestellen Sie auf supremesteroids.eu/checkout und wählen Sie Kryptowährung, um automatisch 20% Rabatt zu erhalten.',
        'Kopieren Sie den genauen EUR-Betrag und die Supreme Steroids EU Wallet-Adresse aus Ihrer Bestellbestätigung oder E-Mail.',
        'Öffnen Sie MoonPay.com, wählen Sie Bitcoin (BTC), Ethereum (ETH) oder Tether (USDT TRC-20) und geben Sie den reduzierten EUR-Betrag ein.',
        'Fügen Sie unsere Supreme Steroids EU Wallet-Adresse als Zieladresse ein (jedes Zeichen und Netzwerk prüfen).',
        'Schließen Sie die kurze Verifizierung ab und bezahlen Sie per Debit-/Kreditkarte, Apple Pay oder SEPA.',
        'Sobald MoonPay den Status „Completed“ / „Abgeschlossen“ anzeigt, senden Sie uns einen Screenshot mit Ihrer Bestellnummer oder tragen den TX-Hash auf Ihrer Bestellseite ein.',
      ],
    },
    {
      id: 'bitcoincom',
      optionLabel: 'Option #2',
      name: 'buy.bitcoin.com',
      tagline: 'Einfacher Direktkauf von Bitcoin & Krypto direkt an unsere Wallet.',
      url: 'https://buy.bitcoin.com/',
      urlLabel: 'buy.bitcoin.com öffnen',
      bestFor: 'Direkte BTC / ETH Überweisungen',
      steps: [
        'Schließen Sie den Checkout auf supremesteroids.eu mit Kryptowährung ab (20% Rabatt wird automatisch angewendet).',
        'Notieren Sie Ihre Bestellnummer (SS-...) und kopieren Sie unsere Empfangs-Wallet-Adresse aus der Bestätigung.',
        'Besuchen Sie buy.bitcoin.com, wählen Sie Ihre Kryptowährung (z. B. BTC oder ETH) und geben Sie den reduzierten EUR-Betrag ein.',
        'Geben Sie unsere Supreme Steroids EU Wallet-Adresse als Empfängeradresse ein.',
        'Folgen Sie den Zahlungsanweisungen auf dem Bildschirm, um den Kauf zu bestätigen.',
        'Sobald der Status „Completed“ anzeigt, senden Sie uns einen Screenshot mit Ihrer Bestellnummer oder reichen den TX-Hash auf Ihrer Bestellseite ein.',
      ],
    },
    {
      id: 'coinbase',
      optionLabel: 'Option #3',
      name: 'Coinbase.com',
      tagline: 'Vertrauenswürdige EU-Börse für sofortige EUR-Kryptokäufe und Wallet-Transfers.',
      url: 'https://www.coinbase.com/',
      urlLabel: 'Coinbase.com öffnen',
      bestFor: 'Für bestehende Krypto-Nutzer',
      steps: [
        'Bestellen Sie auf supremesteroids.eu/checkout und wählen Sie Kryptowährung für automatische 20% Rabatt.',
        'Melden Sie sich bei Coinbase an (oder erstellen Sie ein Konto) und kaufen Sie BTC, ETH oder USDT für Ihren reduzierten EUR-Betrag.',
        'Wählen Sie in Coinbase „Senden & Empfangen“ → „Senden“.',
        'Fügen Sie die genaue Supreme Steroids EU Wallet-Adresse ein und bestätigen Sie Betrag und Netzwerk.',
        'Prüfen Sie die Netzwerkgebühr und klicken Sie auf „Jetzt senden“.',
        'Machen Sie einen Screenshot, sobald der Transfer „Abgeschlossen“ ist, und senden Sie ihn per WhatsApp, Telegram oder E-Mail — oder tragen Sie den TX-Hash auf der Bestellseite ein.',
      ],
    },
  ],
};

const FR_COPY: HowToPayCryptoCopy = {
  seoTitle: 'Comment acheter et payer en crypto (−20 %) | Supreme Steroids EU',
  seoDescription:
    'Guide étape par étape pour acheter et payer en Bitcoin (BTC), Ethereum (ETH) ou Tether USDT (TRC-20) sur Supreme Steroids EU avec MoonPay, buy.bitcoin.com ou Coinbase et économiser 20 % automatiquement.',
  heroBadge: '20 % de réduction automatique · Aucun code requis',
  heroTitle: 'Comment acheter et payer en crypto (−20 %)',
  heroIntroPrefix: 'Le paiement en cryptomonnaie (',
  heroIntroCoins: 'BTC / ETH / USDT TRC-20',
  heroIntroMid: ') sur ',
  heroIntroBrand: 'Supreme Steroids EU',
  heroIntroMid2: ' déduit automatiquement ',
  heroIntroDiscount: '20 % du sous-total produits',
  heroIntroSuffix:
    ' au moment du paiement en EUR. Pas encore de crypto ? Suivez l’une de nos 3 méthodes simples ci-dessous.',
  shopCta: 'Boutique & −20 %',
  whatsappCta: 'Besoin d’aide ? WhatsApp',
  telegramCta: 'Chat Telegram',
  chooseProviderEyebrow: 'Instructions de paiement — Choisissez votre fournisseur',
  viewingInstructions: 'Guide sélectionné',
  viewGuide: 'Voir le guide étape par étape →',
  stepByStepSuffix: 'Étape par étape',
  howToPayWith: 'Comment payer avec',
  finalStepEyebrow: 'Dernière étape importante',
  finalStepTitle: 'Envoyez votre capture une fois « Terminé »',
  finalStepBodyPrefix:
    'Après le paiement, soumettez votre hash de transaction sur la page de confirmation ou envoyez-nous une capture dès que le statut indique ',
  finalStepCompletedWord: '« Terminé »',
  finalStepBodyMid: ' avec votre numéro de commande (',
  finalStepBodySuffix:
    ') via WhatsApp, Telegram ou e-mail ({email}) pour une validation prioritaire et un envoi UE rapide.',
  sendWhatsApp: 'Envoyer sur WhatsApp',
  sendTelegram: 'Envoyer sur Telegram',
  emailScreenshot: 'Envoyer par e-mail',
  emailSubject: 'Capture de paiement crypto — Supreme Steroids EU',
  trust1: '20 % de réduction automatique sur les commandes crypto',
  trust2: 'BTC · ETH (ERC-20) · USDT (TRC-20) acceptés',
  trust3: 'Expédition UE discrète avec suivi dès confirmation',
  providers: [
    {
      id: 'moonpay',
      optionLabel: 'Option n°1',
      name: 'MoonPay',
      tagline: 'Achat rapide par carte, Apple Pay ou virement SEPA en quelques minutes.',
      url: 'https://www.moonpay.com/buy',
      urlLabel: 'Ouvrir MoonPay.com',
      bestFor: 'Idéal pour les débutants',
      steps: [
        'Passez votre commande sur supremesteroids.eu/checkout et choisissez Cryptomonnaie pour recevoir −20 % automatiquement.',
        'Copiez le montant exact en EUR et l’adresse du portefeuille Supreme Steroids EU affichés sur votre confirmation ou dans votre e-mail.',
        'Rendez-vous sur MoonPay.com, sélectionnez Bitcoin (BTC), Ethereum (ETH) ou Tether (USDT TRC-20) et saisissez le montant réduit en EUR.',
        'Collez notre adresse Supreme Steroids EU comme portefeuille de destination (vérifiez chaque caractère et le réseau).',
        'Effectuez la vérification rapide et payez par carte bancaire, Apple Pay ou virement SEPA.',
        'Une fois le statut « Completed » / « Terminé » affiché sur MoonPay, faites une capture et envoyez-la-nous avec votre référence (ou saisissez le hash TX sur la page commande).',
      ],
    },
    {
      id: 'bitcoincom',
      optionLabel: 'Option n°2',
      name: 'buy.bitcoin.com',
      tagline: 'Achat direct de Bitcoin et crypto envoyé directement vers notre portefeuille.',
      url: 'https://buy.bitcoin.com/',
      urlLabel: 'Ouvrir buy.bitcoin.com',
      bestFor: 'Transferts directs BTC / ETH',
      steps: [
        'Finalisez votre commande sur supremesteroids.eu en sélectionnant Cryptomonnaie (remise de 20 % appliquée automatiquement).',
        'Notez votre référence unique (SS-...) et copiez notre adresse de réception depuis votre confirmation.',
        'Allez sur buy.bitcoin.com, choisissez votre cryptomonnaie (BTC ou ETH) et saisissez votre total réduit en EUR.',
        'Indiquez notre adresse Supreme Steroids EU comme adresse destinataire.',
        'Suivez les étapes affichées à l’écran pour confirmer votre achat.',
        'Dès que la transaction affiche « Completed », envoyez-nous la capture avec votre numéro de commande ou soumettez le hash TX sur votre page commande.',
      ],
    },
    {
      id: 'coinbase',
      optionLabel: 'Option n°3',
      name: 'Coinbase.com',
      tagline: 'Plateforme européenne reconnue pour acheter en EUR et transférer instantanément.',
      url: 'https://www.coinbase.com/',
      urlLabel: 'Ouvrir Coinbase.com',
      bestFor: 'Utilisateurs ayant déjà un portefeuille',
      steps: [
        'Passez commande sur supremesteroids.eu/checkout et choisissez Cryptomonnaie pour verrouiller vos −20 %.',
        'Connectez-vous à Coinbase (ou créez un compte) et achetez BTC, ETH ou USDT pour le montant réduit en EUR.',
        'Sélectionnez « Envoyer et recevoir » → « Envoyer » dans Coinbase.',
        'Collez l’adresse exacte du portefeuille Supreme Steroids EU indiquée pour votre commande et vérifiez le montant et le réseau.',
        'Vérifiez les frais réseau puis cliquez sur « Envoyer maintenant ».',
        'Faites une capture une fois le transfert « Terminé » et partagez-la via WhatsApp, Telegram ou e-mail — ou soumettez le hash TX sur votre page commande.',
      ],
    },
  ],
};

const ES_COPY: HowToPayCryptoCopy = {
  seoTitle: 'Cómo comprar y pagar con cripto (Ahorra 20%) | Supreme Steroids EU',
  seoDescription:
    'Guía paso a paso para comprar y pagar con Bitcoin (BTC), Ethereum (ETH) o Tether USDT (TRC-20) en Supreme Steroids EU con MoonPay, buy.bitcoin.com o Coinbase y ahorrar un 20% automáticamente.',
  heroBadge: '20% DTO. automático · Sin código de cupón',
  heroTitle: 'Cómo comprar y pagar con cripto (Ahorra 20%)',
  heroIntroPrefix: 'Pagar con criptomonedas (',
  heroIntroCoins: 'BTC / ETH / USDT TRC-20',
  heroIntroMid: ') en ',
  heroIntroBrand: 'Supreme Steroids EU',
  heroIntroMid2: ' descuenta automáticamente un ',
  heroIntroDiscount: '20% del subtotal de productos',
  heroIntroSuffix:
    ' al finalizar tu pedido en EUR. ¿Aún no tienes cripto? Sigue una de nuestras 3 opciones paso a paso.',
  shopCta: 'Comprar y ahorrar 20%',
  whatsappCta: '¿Ayuda? Chat en WhatsApp',
  telegramCta: 'Chat en Telegram',
  chooseProviderEyebrow: 'Instrucciones de pago — Elige tu proveedor',
  viewingInstructions: 'Viendo instrucciones',
  viewGuide: 'Ver guía paso a paso →',
  stepByStepSuffix: 'Paso a paso',
  howToPayWith: 'Cómo pagar con',
  finalStepEyebrow: 'Último paso importante',
  finalStepTitle: 'Envía tu captura cuando aparezca “Completado”',
  finalStepBodyPrefix:
    'Tras realizar el pago, envía el hash de transacción en tu página de confirmación o mándanos una captura cuando el estado muestre ',
  finalStepCompletedWord: '“Completado”',
  finalStepBodyMid: ' junto con tu referencia de pedido (',
  finalStepBodySuffix:
    ') por WhatsApp, Telegram o correo ({email}) para verificación prioritaria y envío rápido en la UE.',
  sendWhatsApp: 'Enviar por WhatsApp',
  sendTelegram: 'Enviar por Telegram',
  emailScreenshot: 'Enviar por correo',
  emailSubject: 'Captura de pago cripto — Supreme Steroids EU',
  trust1: '20% de descuento automático en pedidos cripto',
  trust2: 'Aceptamos BTC · ETH (ERC-20) · USDT (TRC-20)',
  trust3: 'Envío discreto con seguimiento en la UE tras confirmar',
  providers: [
    {
      id: 'moonpay',
      optionLabel: 'Opción #1',
      name: 'MoonPay',
      tagline: 'Compra rápida con tarjeta, Apple Pay o transferencia SEPA en minutos.',
      url: 'https://www.moonpay.com/buy',
      urlLabel: 'Abrir MoonPay.com',
      bestFor: 'Más rápido para principiantes',
      steps: [
        'Realiza tu pedido en supremesteroids.eu/checkout y selecciona Criptomoneda para recibir automáticamente un 20% de descuento.',
        'Copia el total exacto en EUR y la dirección de wallet de Supreme Steroids EU que aparece en tu confirmación o correo.',
        'Entra en MoonPay.com, elige Bitcoin (BTC), Ethereum (ETH) o Tether (USDT TRC-20) e introduce el total con descuento en EUR.',
        'Pega nuestra dirección de wallet de Supreme Steroids EU como destino (comprueba cada carácter y la red).',
        'Completa la verificación rápida y paga con tarjeta, Apple Pay o transferencia SEPA.',
        'Cuando MoonPay muestre el estado "Completed" / "Completado", haz una captura y envíanosla con tu referencia (o pega el hash TX en la página del pedido).',
      ],
    },
    {
      id: 'bitcoincom',
      optionLabel: 'Opción #2',
      name: 'buy.bitcoin.com',
      tagline: 'Compra directa y sencilla de Bitcoin y cripto enviada a nuestra wallet.',
      url: 'https://buy.bitcoin.com/',
      urlLabel: 'Abrir buy.bitcoin.com',
      bestFor: 'Transferencias directas BTC / ETH',
      steps: [
        'Completa el pedido en supremesteroids.eu seleccionando Criptomoneda (descuento del 20% aplicado automáticamente).',
        'Anota tu número de pedido (SS-...) y copia nuestra dirección de recepción desde la pantalla o correo de confirmación.',
        'Ve a buy.bitcoin.com, selecciona tu criptomoneda (BTC o ETH) e introduce tu total reducido en EUR.',
        'Introduce nuestra dirección de wallet de Supreme Steroids EU como dirección de destino.',
        'Sigue las instrucciones en pantalla para confirmar la compra.',
        'Cuando el estado sea "Completed", envíanos una captura junto con tu número de pedido o envía el hash TX en la página de tu pedido.',
      ],
    },
    {
      id: 'coinbase',
      optionLabel: 'Opción #3',
      name: 'Coinbase.com',
      tagline: 'Exchange de confianza en la UE para compras instantáneas en EUR y envíos.',
      url: 'https://www.coinbase.com/',
      urlLabel: 'Abrir Coinbase.com',
      bestFor: 'Usuarios con cartera cripto',
      steps: [
        'Haz tu pedido en supremesteroids.eu/checkout y elige Criptomoneda para asegurar tu 20% de descuento automático.',
        'Inicia sesión en Coinbase (o crea una cuenta) y compra BTC, ETH o USDT por el importe reducido en EUR.',
        'Selecciona "Enviar y recibir" → "Enviar" en Coinbase.',
        'Pega la dirección exacta de wallet de Supreme Steroids EU para tu pedido y confirma importe y red.',
        'Revisa la comisión de red y pulsa "Enviar ahora".',
        'Haz una captura cuando la transferencia figure como "Completada" y compártela por WhatsApp, Telegram o correo — o pega el hash TX en tu pedido.',
      ],
    },
  ],
};

const NL_COPY: HowToPayCryptoCopy = {
  seoTitle: 'Hoe kopen & betalen met crypto (20% korting) | Supreme Steroids EU',
  seoDescription:
    'Stapsgewijze gids om te kopen en betalen met Bitcoin (BTC), Ethereum (ETH) of Tether USDT (TRC-20) bij Supreme Steroids EU via MoonPay, buy.bitcoin.com of Coinbase met automatisch 20% korting.',
  heroBadge: 'Automatisch 20% KORTING · Geen kortingscode nodig',
  heroTitle: 'Hoe kopen & betalen met crypto (20% korting)',
  heroIntroPrefix: 'Betalen met cryptovaluta (',
  heroIntroCoins: 'BTC / ETH / USDT TRC-20',
  heroIntroMid: ') bij ',
  heroIntroBrand: 'Supreme Steroids EU',
  heroIntroMid2: ' trekt automatisch ',
  heroIntroDiscount: '20% korting af van uw productsubtotaal',
  heroIntroSuffix:
    ' bij het afrekenen in EUR. Nog geen crypto? Volg een van onze 3 eenvoudige opties hieronder.',
  shopCta: 'Shop & bespaar 20%',
  whatsappCta: 'Hulp nodig? WhatsApp-chat',
  telegramCta: 'Chat op Telegram',
  chooseProviderEyebrow: 'Betaalinstructies — Kies uw aanbieder',
  viewingInstructions: 'Instructies geopend',
  viewGuide: 'Bekijk stappenplan →',
  stepByStepSuffix: 'Stap voor stap',
  howToPayWith: 'Betalen met',
  finalStepEyebrow: 'Belangrijke laatste stap',
  finalStepTitle: 'Stuur uw screenshot zodra de status “Voltooid” is',
  finalStepBodyPrefix:
    'Dien na betaling uw transactie-hash in op uw orderbevestigingspagina of stuur ons een screenshot zodra de status ',
  finalStepCompletedWord: '“Voltooid”',
  finalStepBodyMid: ' toont, samen met uw bestelnummer (',
  finalStepBodySuffix:
    ') via WhatsApp, Telegram of e-mail ({email}) voor snelle verificatie en EU-verzending.',
  sendWhatsApp: 'Stuur via WhatsApp',
  sendTelegram: 'Stuur via Telegram',
  emailScreenshot: 'Mail screenshot',
  emailSubject: 'Crypto-betalingsbewijs — Supreme Steroids EU',
  trust1: 'Automatisch 20% korting op cryptobestellingen',
  trust2: 'BTC · ETH (ERC-20) · USDT (TRC-20) geaccepteerd',
  trust3: 'Discrete traceerbare EU-verzending na bevestiging',
  providers: [
    {
      id: 'moonpay',
      optionLabel: 'Optie #1',
      name: 'MoonPay',
      tagline: 'Snel afrekenen met betaalkaart, Apple Pay of SEPA-overboeking in enkele minuten.',
      url: 'https://www.moonpay.com/buy',
      urlLabel: 'Open MoonPay.com',
      bestFor: 'Snelste keuze voor beginners',
      steps: [
        'Plaats uw bestelling op supremesteroids.eu/checkout en kies Cryptovaluta voor automatisch 20% korting.',
        'Kopieer het exacte EUR-totaalbedrag en het Supreme Steroids EU wallet-adres uit uw bevestigingsscherm of e-mail.',
        'Ga naar MoonPay.com, selecteer Bitcoin (BTC), Ethereum (ETH) of Tether (USDT TRC-20) en vul uw verlaagde EUR-bedrag in.',
        'Plak ons Supreme Steroids EU wallet-adres als doelwallet (controleer elk teken en netwerk).',
        'Rond de korte verificatie af en betaal met pinpas/creditcard, Apple Pay of SEPA-overboeking.',
        'Zodra MoonPay de status "Completed" / "Voltooid" toont, maakt u een screenshot en stuurt u dit met uw bestelnummer (of vult u de TX-hash in op uw bestelpagina).',
      ],
    },
    {
      id: 'bitcoincom',
      optionLabel: 'Optie #2',
      name: 'buy.bitcoin.com',
      tagline: 'Eenvoudig direct Bitcoin & crypto kopen en rechtstreeks naar onze wallet sturen.',
      url: 'https://buy.bitcoin.com/',
      urlLabel: 'Open buy.bitcoin.com',
      bestFor: 'Directe BTC / ETH overboekingen',
      steps: [
        'Rond het afrekenen af op supremesteroids.eu met Cryptovaluta (20% korting wordt automatisch toegepast).',
        'Noteer uw bestelnummer (SS-...) en kopieer ons ontvangstadres uit uw bevestiging.',
        'Ga naar buy.bitcoin.com, kies uw cryptovaluta (bijv. BTC of ETH) en vul het verlaagde EUR-bedrag in.',
        'Vul ons Supreme Steroids EU wallet-adres in als ontvangstadres.',
        'Volg de betaalinstructies op het scherm om uw aankoop te bevestigen.',
        'Zodra de transactie op "Completed" staat, stuurt u ons een screenshot met uw bestelnummer of dient u de transactie-hash in op uw bestelpagina.',
      ],
    },
    {
      id: 'coinbase',
      optionLabel: 'Optie #3',
      name: 'Coinbase.com',
      tagline: 'Betrouwbare EU-exchange voor directe EUR-aankopen en wallet-overboekingen.',
      url: 'https://www.coinbase.com/',
      urlLabel: 'Open Coinbase.com',
      bestFor: 'Voor bestaande crypto-gebruikers',
      steps: [
        'Plaats uw bestelling op supremesteroids.eu/checkout en selecteer Cryptovaluta voor automatisch 20% korting.',
        'Log in bij Coinbase (of maak een account aan) en koop BTC, ETH of USDT voor uw verlaagde EUR-bedrag.',
        'Kies in Coinbase voor "Verzenden & ontvangen" → "Verzenden".',
        'Plak het exacte Supreme Steroids EU wallet-adres van uw bestelling en controleer bedrag en netwerk.',
        'Controleer de netwerkkosten en klik op "Nu verzenden".',
        'Maak een screenshot zodra de overboeking "Voltooid" is en stuur dit via WhatsApp, Telegram of e-mail — of dien de TX-hash in op uw bestelpagina.',
      ],
    },
  ],
};

const CRYPTO_GUIDE_BY_LOCALE: Record<LocaleCode, HowToPayCryptoCopy> = {
  en: EN_COPY,
  de: DE_COPY,
  fr: FR_COPY,
  es: ES_COPY,
  nl: NL_COPY,
};

export function getHowToPayCryptoCopy(locale: LocaleCode): HowToPayCryptoCopy {
  return CRYPTO_GUIDE_BY_LOCALE[locale] ?? EN_COPY;
}
