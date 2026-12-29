// Public, stateless numeric contract for one existing calculator. All values
// must be supplied explicitly; examples are not silently applied as defaults.
export const MEDIA_TYPE = 'application/vnd.represent.renewal-relocation.v1+json';
export const VERSION = '1.0.0';
export const PATH = '/renewal-vs-relocation';
export const SOURCE = 'https://represent.au' + PATH;
export const DISCOVERY_CALL = 'https://represent.au/book-a-call';
const integer = (minimum, maximum, description) => ({ type: 'integer', minimum, maximum, description });
const number = (minimum, maximum, description) => ({ type: 'number', minimum, maximum, description });
const area = description => integer(1, 100000, description);
const rate = description => number(0, 10000, description);
const months = description => number(0, 12, description);
const cost = description => integer(0, 100000000, description);

export const fields = Object.freeze({
  term_years: integer(1, 25, 'Common comparison period, whole years.'),
  annual_review_percent: number(0, 25, 'One common annual percentage for rent AND outgoings in both options; enter 3.5 for 3.5%.'),
  current_area_m2: area('Current premises lettable area, whole square metres.'),
  renewal_net_rent_aud_m2_pa: rate('Year-one renewal net rent, AUD per square metre per year, excluding GST.'),
  renewal_outgoings_aud_m2_pa: rate('Year-one renewal outgoings, AUD per square metre per year, excluding GST.'),
  renewal_rent_free_months: months('Renewal rent-free months, deducted at year-one NET rent only.'),
  renewal_upgrade_aud: cost('Tenant-funded renewal upgrade/refurbishment, whole AUD excluding GST.'),
  new_area_m2: area('Alternative premises lettable area, whole square metres.'),
  relocation_net_rent_aud_m2_pa: rate('Year-one alternative net rent, AUD per square metre per year, excluding GST.'),
  relocation_outgoings_aud_m2_pa: rate('Year-one alternative outgoings, AUD per square metre per year, excluding GST.'),
  relocation_rent_free_months: months('Alternative rent-free months, deducted at year-one NET rent only.'),
  relocation_fitout_aud: cost('Tenant-funded fit-out NET of landlord fit-out contribution, whole AUD excluding GST. Do not double-count incentives.'),
  relocation_moving_aud: cost('Relocation and moving costs, whole AUD excluding GST.'),
  relocation_make_good_aud: cost('Make-good payable on leaving current premises, whole AUD excluding GST.'),
  overlap_months: months('Months holding both premises; extra cost is starting renewal rent plus outgoings for the current premises.'),
});
export const example = Object.freeze({
  term_years: 5, annual_review_percent: 3.5, current_area_m2: 1200,
  renewal_net_rent_aud_m2_pa: 182, renewal_outgoings_aud_m2_pa: 48,
  renewal_rent_free_months: 2, renewal_upgrade_aud: 45000, new_area_m2: 1150,
  relocation_net_rent_aud_m2_pa: 168, relocation_outgoings_aud_m2_pa: 44,
  relocation_rent_free_months: 8, relocation_fitout_aud: 380000,
  relocation_moving_aud: 65000, relocation_make_good_aud: 85000, overlap_months: 2,
});
export const publishedExample = Object.freeze({
  term_years: 5, annual_review_percent: 0, current_area_m2: 500,
  renewal_net_rent_aud_m2_pa: 240, renewal_outgoings_aud_m2_pa: 0,
  renewal_rent_free_months: 1.5, renewal_upgrade_aud: 10000, new_area_m2: 500,
  relocation_net_rent_aud_m2_pa: 210, relocation_outgoings_aud_m2_pa: 0,
  relocation_rent_free_months: 6, relocation_fitout_aud: 85000,
  relocation_moving_aud: 20000, relocation_make_good_aud: 30000, overlap_months: 0,
});
export const basis = Object.freeze([
  'Indicative nominal undiscounted AUD cash costs, excluding GST; not a financial, legal, tax or valuation recommendation.',
  'Both scenarios have the same comparison term and annual escalation on rent AND outgoings after year one.',
  'Rent-free months are valued at year-one net rent, deducted once in year one; outgoings still apply.',
  'Fit-out input is tenant-funded after landlord fit-out contributions; do not count incentives twice.',
  'Renewal upgrade, relocation fit-out, moving, make-good and overlap are charged in year one. Renewal ordinarily defers make-good.',
  'Overlap uses the current area and starting renewal net rent plus outgoings, as in the website model. Verify actual overlap lease terms separately.',
  'Excludes financing, GST, tax, discounting, depreciation, productivity/staff effects, business disruption and non-financial suitability.',
  'Ranges intentionally limit the pilot to whole years/areas/one-off dollars, 0–25% escalation and 0–12 months rent-free or overlap. Request clarification rather than inventing assumptions.',
  'Amounts are independently rounded to cents; the original browser rounds display amounts to whole dollars. Differences use unrounded costs; rounding may create a one-cent discrepancy.',
  'A cost difference below AUD 1 in absolute value is labelled level, matching the browser headline threshold. Financial cost alone does not decide whether a business should move.',
]);
const numeric = description => ({ type: 'number', description });
const obj = properties => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const string = description => ({ type: 'string', description });
const money = description => numeric(description + ' AUD, excluding GST.');
export const outputSchema = obj({
  schema_version: { const: VERSION }, source_url: { const: SOURCE },
  decision_basis: { const: 'nominal_cost_only' }, currency: { const: 'AUD' }, gst_included: { const: false },
  inputs: obj(fields),
  results: obj({
    renewal_total_aud: money('Renewal total over term.'),
    relocation_total_aud: money('Relocation total over term.'),
    relocation_minus_renewal_aud: money('Signed relocation less renewal; positive means renewal costs less.'),
    absolute_cost_difference_aud: money('Absolute unrounded difference, then rounded.'),
    lower_cost: { enum: ['renewal', 'relocation', 'level'] },
    relocation_upfront_capital_aud: money('Fit-out + moving + make-good only; excludes overlap and incentive.'),
    break_even_relocation_net_rent_aud_m2_pa: { type: ['number','null'], description: 'Alternative year-one net rent AUD/m²/year at equal total cost; null when no unique solution. A negative value means no non-negative break-even rent.' },
    renewal_effective_occupancy_aud_m2_pa: numeric('Renewal total divided by term and current area, AUD/m²/year.'),
    relocation_effective_occupancy_aud_m2_pa: numeric('Relocation total divided by term and new area, AUD/m²/year.'),
    renewal_breakdown: obj({
      gross_occupancy_aud: money('Rent plus outgoings over term.'), incentive_deduction_aud: money('Positive deduction.'),
      upgrade_aud: money('Renewal upgrade.'), total_aud: money('Total.'),
    }),
    relocation_breakdown: obj({
      gross_occupancy_aud: money('Rent plus outgoings over term.'), incentive_deduction_aud: money('Positive deduction.'),
      fitout_aud: money('Net tenant fit-out.'), moving_aud: money('Moving.'), make_good_aud: money('Make-good.'),
      overlap_aud: money('Overlap.'), total_aud: money('Total.'),
    }),
    yearly_costs: { type: 'array', minItems: 1, maxItems: 25, items: obj({
      year: { type: 'integer' }, renewal_aud: money('Annual renewal cost.'), relocation_aud: money('Annual relocation cost.'),
      relocation_minus_renewal_aud: money('Signed annual difference.'), cumulative_difference_aud: money('Signed cumulative difference.'),
    }) },
  }),
  assumptions_and_limitations: { type: 'array', items: { type: 'string' } },
  warnings: { type: 'array', items: { type: 'string' } },
  discovery_call_url: { const: DISCOVERY_CALL },
});
export const schema = Object.freeze({
  name: 'represent_renewal_vs_relocation',
  schema_version: VERSION,
  description: 'Calculate the indicative cost of renewing versus relocating commercial premises, using the same existing Represent Commercial website model. No enquiries or bookings are created.',
  source_url: SOURCE,
  invocation: {
    url_path: PATH, method: 'POST', headers: { Accept: MEDIA_TYPE, 'Content-Type': 'application/json' },
    body: 'JSON object of all 15 numeric inputs; no personal information, additional fields or assumptions omitted.',
    discovery: { method: 'GET', headers: { Accept: MEDIA_TYPE } },
    preview_only: false, request_body_limit_bytes: 4096,
  },
  input_schema: { ...obj(fields), examples: [example, publishedExample] },
  output_schema: outputSchema,
  assumptions_and_limitations: basis,
  discovery_call_url: DISCOVERY_CALL,
  errors: { 400: 'Malformed JSON/encoding or unsupported credentials', 403: 'Cross-origin request', 405: 'Method not allowed', 413: 'Payload too large', 415: 'Unsupported media or content encoding', 422: 'Missing, unexpected or invalid inputs' },
});
