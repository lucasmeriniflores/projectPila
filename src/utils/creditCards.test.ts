import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCreditCardOverview,
  computeInvoiceMonthKey,
  computeUnpaidInvoicesTotalForMonth,
  computeUpcomingOutflowForMonth,
  getInvoiceTimingLabel,
} from './creditCards';
import { AppData, CreditCard } from '../types/finance';

const SAMPLE_CARD: CreditCard = {
  id: 'card-1',
  name: 'Nubank',
  limit: 5000,
  closingDay: 3,
  dueDay: 10,
  color: 'violet',
};

test('computeInvoiceMonthKey routes purchases after closingDay into next month invoice', () => {
  assert.equal(computeInvoiceMonthKey('2026-12-03', 3), '2026-12');
  assert.equal(computeInvoiceMonthKey('2026-12-04', 3), '2027-01');
  assert.equal(computeInvoiceMonthKey('2026-12-28', 3), '2027-01');
});

test('buildCreditCardOverview tracks open/closed/paid invoices and available limit accurately', () => {
  const appData: AppData = {
    version: 2,
    creditCards: [SAMPLE_CARD],
    paidInvoices: {
      'card-1:2026-11': { paidAt: '2026-11-10T12:00:00Z', amount: 400 },
    },
    months: {
      '2026-11': {
        month: 11,
        year: 2026,
        income: 0,
        categories: [],
        directExpenses: [
          {
            id: 'e-nov',
            amount: 400,
            description: 'Supermercado',
            date: '2026-11-01',
            createdAt: 1,
            cardId: 'card-1',
            invoiceMonthKey: '2026-11',
          },
        ],
        updatedAt: '2026-11-01T00:00:00Z',
      },
      '2026-12': {
        month: 12,
        year: 2026,
        income: 0,
        categories: [],
        directExpenses: [
          {
            id: 'e-dec-closed',
            amount: 1200,
            description: 'Mercado',
            date: '2026-12-02',
            createdAt: 2,
            cardId: 'card-1',
            invoiceMonthKey: '2026-12',
          },
          {
            id: 'e-jan-open',
            amount: 550,
            description: 'Uber + iFood',
            date: '2026-12-06',
            createdAt: 3,
            cardId: 'card-1',
            invoiceMonthKey: '2027-01',
          },
        ],
        updatedAt: '2026-12-06T00:00:00Z',
      },
    },
  };

  const today = new Date(2026, 11, 8); // Dec 8, 2026 (between closing 3 and due 10)
  const overview = buildCreditCardOverview(SAMPLE_CARD, appData, 12, 2026, today);

  assert.equal(overview.currentMonthInvoice.status, 'closed');
  assert.equal(overview.currentMonthInvoice.total, 1200);
  assert.equal(overview.nextOpenInvoice.monthKey, '2027-01');
  assert.equal(overview.nextOpenInvoice.status, 'open');
  assert.equal(overview.nextOpenInvoice.total, 550);

  // Paid Nov (400) does NOT count against used limit; Dec (1200) + Jan (550) = 1750
  assert.equal(overview.usedLimit, 1750);
  assert.equal(overview.availableLimit, 3250);

  assert.equal(computeUnpaidInvoicesTotalForMonth(appData, 12, 2026, today), 1200);
});

test('computeUpcomingOutflowForMonth sums unpaid invoices plus pending active recurring bills', () => {
  const appData: AppData = {
    version: 2,
    creditCards: [SAMPLE_CARD],
    recurringTemplates: [
      {
        id: 'rec-1',
        type: 'expense',
        name: 'Internet Fibra',
        amount: 120,
        dayOfMonth: 15,
        startMonth: 12,
        startYear: 2026,
        active: true,
        isSubscription: true,
      },
    ],
    months: {
      '2026-12': {
        month: 12,
        year: 2026,
        income: 5000,
        categories: [],
        directExpenses: [
          {
            id: 'e1',
            amount: 300,
            description: 'Compra cartão',
            date: '2026-12-01',
            createdAt: 1,
            cardId: 'card-1',
            invoiceMonthKey: '2026-12',
          },
        ],
        updatedAt: '2026-12-01T00:00:00Z',
      },
    },
  };

  const outflow = computeUpcomingOutflowForMonth(appData, 12, 2026, new Date(2026, 11, 8));
  assert.equal(outflow.unpaidInvoices, 300);
  assert.equal(outflow.pendingRecurringBills, 120);
  assert.equal(outflow.totalUpcoming, 420);
});

test('getInvoiceTimingLabel produces clear closing and due countdowns', () => {
  assert.equal(
    getInvoiceTimingLabel(
      { status: 'closed', closingDateIso: '2026-12-03', dueDateIso: '2026-12-10' },
      new Date(2026, 11, 8)
    ),
    'Vence em 2 dias'
  );
  assert.equal(
    getInvoiceTimingLabel(
      { status: 'open', closingDateIso: '2026-12-15', dueDateIso: '2026-12-22' },
      new Date(2026, 11, 15)
    ),
    'Fecha hoje'
  );
  assert.equal(
    getInvoiceTimingLabel(
      { status: 'overdue', closingDateIso: '2026-12-03', dueDateIso: '2026-12-10' },
      new Date(2026, 11, 12)
    ),
    'Venceu há 2 dias'
  );
  assert.equal(
    getInvoiceTimingLabel(
      { status: 'paid', closingDateIso: '2026-12-03', dueDateIso: '2026-12-10' },
      new Date(2026, 11, 8)
    ),
    null
  );
});

