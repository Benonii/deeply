import { MONTHLY_MINIMUM_TEXT, SERVER_COURSE_PRICE_TEXT } from '../lib/money';

const PRICE_LINES = [
  { product: 'Chat', price: 'about a tenth of a cent a message' },
  { product: 'Courses your Claude builds', price: 'free' },
  { product: 'Courses Deeply builds', price: SERVER_COURSE_PRICE_TEXT },
  { product: 'Monthly minimum', price: `${MONTHLY_MINIMUM_TEXT} once a card is on file` }
];

export const PriceList = () => (
  <dl className="acc-costs">
    {PRICE_LINES.map((line) => (
      <div key={line.product}>
        <dt>{line.product}</dt>
        <dd>{line.price}</dd>
      </div>
    ))}
  </dl>
);
