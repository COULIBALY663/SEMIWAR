import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from 'typeorm';
import { SmsService } from '../../sms/service/sms.service';

/** Identifiant arbitraire du verrou PostgreSQL propre à cette tâche. */
const VERROU_ENVOI = 7_394_201;

interface EnvoiDu {
  presenceId: string;
  parentId: string;
  telephone: string;
  prenom: string;
  nom: string;
  date: string;
}

/**
 * Prévient les parents une fois l'appel verrouillé, donc selon sa version
 * définitive : un absent corrigé en présent pendant les 10 minutes ne
 * déclenche aucun SMS.
 *
 * Les envois restant à faire sont déduits de la base (absence sans SMS
 * journalisé) et non d'un minuteur en mémoire : un redémarrage ou une mise en
 * veille du serveur les retarde sans les perdre.
 */
@Injectable()
export class NotificationAbsencesService {
  private readonly logger = new Logger(NotificationAbsencesService.name);
  /** Évite un renvoi en boucle si la journalisation d'un SMS échoue. */
  private readonly dejaTraites = new Set<string>();

  constructor(
    private readonly dataSource: DataSource,
    private readonly smsService: SmsService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async envoyerNotificationsDues(): Promise<void> {
    // En simulation, journaliser un faux envoi priverait les parents du vrai
    // SMS si un autre serveur utilise la même base.
    if (!this.smsService.getConfiguration().reel) return;

    try {
      await this.dataSource.transaction(async (manager) => {
        // Un seul serveur envoie à la fois ; le verrou est rendu en fin de
        // transaction.
        const [{ obtenu }] = await manager.query(
          'SELECT pg_try_advisory_xact_lock($1) AS obtenu',
          [VERROU_ENVOI],
        );
        if (!obtenu) return;

        const dus: EnvoiDu[] = await manager.query(SQL_ENVOIS_DUS);
        const telephones = new Set<string>();
        for (const envoi of dus) {
          const cle = `${envoi.presenceId}:${envoi.parentId}`;
          // Un seul SMS par minute et par numéro est accepté : l'absence d'un
          // frère ou d'une sœur attend le passage suivant.
          if (this.dejaTraites.has(cle) || telephones.has(envoi.telephone)) {
            continue;
          }
          telephones.add(envoi.telephone);
          this.dejaTraites.add(cle);
          await this.smsService.notifierAbsence(
            envoi.presenceId,
            envoi,
            { id: envoi.parentId, telephone: envoi.telephone },
            envoi.date,
          );
        }
      });
    } catch (error) {
      this.logger.error("Envoi des SMS d'absence interrompu", error as Error);
    }
  }
}

/**
 * Les 5 secondes de marge laissent se terminer une correction enregistrée au
 * dernier instant. Au-delà de 12 h, prévenir le parent n'a plus d'intérêt.
 */
const SQL_ENVOIS_DUS = `
  SELECT p.id AS "presenceId", pa.id AS "parentId", pa.telephone,
         e.prenom, e.nom, a.date::text AS date
  FROM presences p
  JOIN appels a ON a.id = p.appel_id
  JOIN eleves e ON e.id = p.eleve_id
  JOIN eleve_parents ep ON ep.eleve_id = e.id
  JOIN parents pa ON pa.id = ep.parent_id
  WHERE p.statut = 'ABSENT'
    AND a.statut = 'VALIDE'
    AND a.locked_at <= now() - interval '5 seconds'
    AND a.locked_at > now() - interval '12 hours'
    AND NOT EXISTS (
      SELECT 1 FROM sms_logs s
      WHERE s.presence_id = p.id AND s.parent_id = pa.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM sms_logs s
      WHERE s.telephone = pa.telephone
        AND s.sent_at > now() - interval '65 seconds'
    )
  ORDER BY a.locked_at, e.nom, e.prenom
`;
