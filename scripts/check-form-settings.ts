import { missingFormSettings } from '../src/lib/forms/formSettings';

const forms = missingFormSettings(process.env);
if (forms.length > 0) console.warn(`The forms will not send email until these are set: ${forms.join(', ')}.`);
else console.log('Form settings: all set.');
