import { useMemo } from 'react';
import { SectionHead, SectionNote, Card, ScrollTableWrap, Table, UrlLink, Disclaimer } from '../styled_pages/EventRecord.styled';
import { catalogUrl, fmtObservationValue, CATALOG_LABEL, type CatalogValues, type ObservationRow } from '../utils/observations';
import { RecordSection, SectionToggle } from './RecordSection';

/* What a catalogue says about the source itself, for events that aren't bursts: a GW merger's source-frame masses,
 * distance and spin from GWTC (GWOSC), an IceCube alert's energy and signalness from IceCat-1 (NovaTrace
 * scripts/main/enrich/gwtc.ts, icecat.ts). Values as published, each linked to its catalogue. */

const LABEL: Record<string, string> = {
  mass_1_source: 'Primary mass', mass_2_source: 'Secondary mass', total_mass_source: 'Total mass',
  chirp_mass_source: 'Chirp mass', final_mass_source: 'Final (remnant) mass', luminosity_distance: 'Luminosity distance',
  redshift: 'Redshift', chi_eff: 'Effective spin χ_eff', snr: 'Network SNR', false_alarm_rate: 'False-alarm rate',
  p_astro: 'Probability astrophysical', energy: 'Neutrino energy', signalness: 'Signalness',
};
const ORDER = Object.keys(LABEL);
const SOURCE_CATALOGS = new Set(['gwtc', 'icecat']);
const displayUnit = (o: ObservationRow): ObservationRow => ({ ...o, unit: o.unit === 'Msun' ? 'M☉' : o.unit });

export function EventSourceProperties({ catalogs }: { catalogs?: CatalogValues[] }) {
  const rows = useMemo(() => (catalogs ?? [])
    .filter(c => SOURCE_CATALOGS.has(c.catalog))
    .flatMap(c => c.rows.map(o => ({ ...o, source: 'catalog' as const, catalog: c.catalog, catalog_id: c.catalogId })))
    .filter(o => o.value != null && LABEL[o.quantity ?? ''])
    .sort((a, b) => ORDER.indexOf(a.quantity!) - ORDER.indexOf(b.quantity!)), [catalogs]);
  if (!rows.length) return null;
  const gw = rows.some(o => o.catalog === 'gwtc');
  const nu = rows.some(o => o.catalog === 'icecat');

  return (
    <RecordSection id="source">
      <SectionHead>
        <SectionToggle>{gw ? 'Source properties' : 'Neutrino properties'}</SectionToggle>
        <SectionNote>{rows.length} values from {gw && nu ? 'GWTC and IceCat-1' : gw ? 'GWTC' : 'IceCat-1'}</SectionNote>
      </SectionHead>
      <Card>
        <ScrollTableWrap tabIndex={0} role="region" aria-label="Source properties table">
          <Table>
            <thead><tr><th>Property</th><th>Value</th><th>Source</th></tr></thead>
            <tbody>
              {rows.map((o, i) => (
                <tr key={i} title={o.quote ?? undefined}>
                  <td>{LABEL[o.quantity!]}</td>
                  <td>{fmtObservationValue(displayUnit(o))}</td>
                  <td>
                    {catalogUrl(o)
                      ? <UrlLink href={catalogUrl(o)!} target="_blank" rel="noopener noreferrer">{CATALOG_LABEL[o.catalog ?? ''] ?? o.catalog}</UrlLink>
                      : CATALOG_LABEL[o.catalog ?? ''] ?? o.catalog}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </ScrollTableWrap>
        <Disclaimer>
          Catalogue values as published; hover a row for the catalogue entry and version.
          {gw && ' GW source parameters (median and 90% credible interval) are from the Gravitational Wave Open Science Center (gwosc.org), a service of the LIGO Scientific Collaboration, the Virgo Collaboration and KAGRA, used under CC BY 4.0.'}
          {nu && ' Neutrino values are from IceCat-1, the IceCube Event Catalog of Alert Tracks (IceCube Collaboration 2023, ApJS 269, 25).'}
        </Disclaimer>
      </Card>
    </RecordSection>
  );
}
