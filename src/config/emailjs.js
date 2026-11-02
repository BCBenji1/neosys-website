/**
 * emailjs.js - EmailJS credentials for the Request Demo / Contact Sales form.
 * --
 * These three values are the CLIENT-SIDE (public) EmailJS identifiers. They are
 * designed to be exposed in browser code - the Public Key is publishable, NOT a
 * server secret (that's the Private Key, which is never used here).
 *
 * The form submits to the template configured in the EmailJS dashboard, which is
 * addressed to lance24528@yahoo.com. Template variable names must match the keys
 * sent in DemoModal.handleSubmit():
 *   name, agency, email, phone, country, hear_about, message, intent_label
 */
export const EMAILJS = {
  SERVICE_ID:  'service_7ylov43',
  TEMPLATE_ID: 'template_fbi2jpy',
  PUBLIC_KEY:  'kA79gvM-FOFJYDXLs',
}
