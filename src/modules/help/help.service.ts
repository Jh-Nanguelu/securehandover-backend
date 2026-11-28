export interface FaqItem {
  id: string;
  category: 'general' | 'escrow' | 'kyc' | 'handover' | 'disputes';
  question: string;
  answer: string;
}

const FAQS_CATALOG: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'general',
    question: '¿Qué es SecureHandover y cómo protege mis compras?',
    answer:
      'SecureHandover combina verificación de identidad (INE + biometría), custodia digital de fondos (Escrow) y un protocolo presencial de 5 pasos con evidencia fotográfica y firma de voz para eliminar fraudes en entregas físicas.',
  },
  {
    id: 'faq-2',
    category: 'escrow',
    question: '¿Cuándo se libera el dinero al vendedor?',
    answer:
      'Los fondos quedan retenidos en custodia al aceptar la oferta y se liberan únicamente cuando ambas partes completan el protocolo presencial (GPS, inspección física, fotos de evidencia y declaración de voz).',
  },
  {
    id: 'faq-3',
    category: 'kyc',
    question: '¿Por qué debo verificar mi INE y tomarme una selfie?',
    answer:
      'La verificación KYC garantiza que tanto comprador como vendedor sean personas reales con identidad comprobada antes de pactar un encuentro físico de alto valor.',
  },
  {
    id: 'faq-4',
    category: 'handover',
    question: '¿Qué pasa si mi GPS no marca dentro del punto de encuentro?',
    answer:
      'Debes encontrarte dentro del radio seguro configurado (100 metros) alrededor del punto público acordado para habilitar la inspección física y las siguientes etapas del protocolo.',
  },
  {
    id: 'faq-5',
    category: 'disputes',
    question: '¿Qué hago si el artículo no coincide con lo publicado durante la entrega?',
    answer:
      'No apruebes la inspección física. Usa el botón "Congelar por disputa" dentro del traspaso activo; los fondos en custodia quedarán bloqueados de inmediato mientras nuestro equipo revisa las evidencias.',
  },
];

export class HelpService {
  getFaqs(category?: string): FaqItem[] {
    if (!category) {
      return FAQS_CATALOG;
    }
    return FAQS_CATALOG.filter((item) => item.category === category);
  }
}