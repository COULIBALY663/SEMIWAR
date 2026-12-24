import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SmsProvider, SmsSendResult } from './sms-provider.interface';
import { normaliserTelephone } from '../../common/utils/normaliser-telephone';

const ZAVU_API = 'https://api.zavu.dev/v1/messages';
const DELAI_MAX_MS = 15_000;

/** Explications en français des refus les plus courants de Zavu. */
const ERREURS: Record<string, string> = {
  unauthorized: 'clé API Zavu invalide',
  insufficient_balance: 'crédit Zavu insuffisant',
  spend_cap_reached: 'plafond de dépenses Zavu atteint',
  daily_limit_exceeded: 'limite quotidienne de SMS Zavu atteinte',
  rate_limit_exceeded: 'un seul SMS par minute et par numéro est autorisé',
  sending_suspended: 'envois suspendus par Zavu',
  sms_compliance_blocked: 'contenu du message refusé par Zavu',
  destination_unsupported: 'pays de destination non pris en charge',
};

interface ErreurZavu {
  code?: string;
  message?: string;
}

interface ReponseZavu extends ErreurZavu {
  error?: ErreurZavu;
  message?: any;
}

/**
 * Envoi via Zavu (https://www.zavu.dev/docs).
 * Le canal « sms_oneway » ne nécessite pas d'acheter un numéro ; les parents
 * ne peuvent pas répondre.
 */
@Injectable()
export class ZavuSmsProvider implements SmsProvider {
  readonly nom = 'zavu';
  readonly reel = true;
  private readonly logger = new Logger(ZavuSmsProvider.name);
  private readonly apiKey: string;
  private readonly canal: string;
  private readonly indicatifPays: string;

  constructor(configService: ConfigService) {
    this.apiKey = (configService.get<string>('ZAVU_API_KEY') ?? '').trim();
    this.canal = configService.get<string>('ZAVU_CHANNEL') || 'sms_oneway';
    this.indicatifPays = configService.get<string>('SMS_INDICATIF_PAYS', '225');
  }

  static estConfigure(configService: ConfigService): boolean {
    return Boolean(configService.get<string>('ZAVU_API_KEY')?.trim());
  }

  async send(to: string, message: string): Promise<SmsSendResult> {
    const destinataire = normaliserTelephone(to, this.indicatifPays);
    try {
      const res = await fetch(ZAVU_API, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: destinataire,
          channel: this.canal,
          // Un accent peut faire passer le SMS de 160 à 70 caractères par
          // segment facturé : on les retire à l'envoi.
          text: message.normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
        }),
        signal: AbortSignal.timeout(DELAI_MAX_MS),
      });
      const data = (await res.json().catch(() => ({}))) as ReponseZavu;

      if (!res.ok) {
        // Zavu renvoie l'erreur à plat ou sous « error » selon les cas.
        const { code, message: detail } = data.error ?? data;
        const explication = (code && ERREURS[code]) || detail || 'erreur inconnue';
        throw new Error(
          `Zavu a refusé l'envoi (${res.status}${code ? ` ${code}` : ''}) : ${explication}`,
        );
      }

      const envoi = data.message as
        | { id?: string; status?: string; errorMessage?: string | null }
        | undefined;
      if (envoi?.status === 'failed') {
        throw new Error(
          `Zavu n'a pas pu envoyer le SMS : ${envoi.errorMessage ?? 'raison inconnue'}`,
        );
      }
      return {
        success: true,
        providerRef: envoi?.id ?? 'zavu',
        fournisseur: this.nom,
      };
    } catch (error) {
      this.logger.error(`Échec envoi SMS à ${destinataire}`, error as Error);
      return {
        success: false,
        error: (error as Error).message,
        fournisseur: this.nom,
      };
    }
  }
}
