import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { Fragment, useState } from 'react';
import { RECENT_TRANSACTIONS } from '../../data/mockData';
import type { NavItemId, TransactionRecord } from '../../types/dashboard';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import { SegmentedControl } from '../ui/SegmentedControl';

interface RecentTransactionsProps {
  transactions?: TransactionRecord[];
  onNavigate: (id: NavItemId) => void;
}

type StatusFilter = 'All' | 'Completed' | 'Pending';

const STATUS_OPTIONS: { id: StatusFilter; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'Completed', label: 'Completed' },
  { id: 'Pending', label: 'Pending' },
];

export function RecentTransactions({
  transactions = RECENT_TRANSACTIONS,
  onNavigate,
}: RecentTransactionsProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const rows =
    statusFilter === 'All'
      ? transactions
      : transactions.filter((tx) => tx.status === statusFilter);

  const toggleRow = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-wrap">
        <div>
          <CardTitle>Recent Transactions</CardTitle>
          <CardDescription>
            Latest retail and wholesale POS receipts · Click a row to inspect
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          <SegmentedControl
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={(next) => {
              setStatusFilter(next);
              setExpandedId(null);
            }}
            size="xs"
            ariaLabel="Transaction status filter"
          />

          <Button size="sm" variant="ghost" onClick={() => onNavigate('sales-history')}>
            View all
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardHeader>

      <div className="overflow-x-auto">
        {rows.length === 0 ? (
          <div className="flex h-48 items-center justify-center px-6 text-center text-xs text-zinc-500">
            No {statusFilter.toLowerCase()} transactions found.
          </div>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/60 text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">
                <th className="py-2.5 pl-5 pr-3">Receipt</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Items &amp; Quantity</th>
                <th className="px-3 py-2.5">Payment</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]/80 text-[13px]">
              {rows.map((tx) => {
                const isExpanded = expandedId === tx.id;

                return (
                  <Fragment key={tx.id}>
                    <tr
                      onClick={() => toggleRow(tx.id)}
                      aria-expanded={isExpanded}
                      className={`cursor-pointer transition-colors duration-150 ${
                        isExpanded ? 'bg-[#DCFCE7]/50' : 'hover:bg-[#F0FDF4]'
                      }`}
                    >
                      <td className="whitespace-nowrap py-3 pl-5 pr-3 font-medium text-zinc-900 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <ChevronRight
                            className={`h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
                              isExpanded ? 'rotate-90 text-emerald-600' : 'rotate-0'
                            }`}
                          />
                          #{tx.receiptNo}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-zinc-900">{tx.customer}</div>
                        <div className="text-[11px] text-zinc-500">{tx.customerType}</div>
                      </td>
                      <td className="max-w-[260px] px-3 py-3">
                        <div className="truncate text-xs text-zinc-700" title={tx.itemsSummary}>
                          {tx.itemsSummary}
                        </div>
                        <div className="text-[11px] text-zinc-400 tabular-nums">
                          {tx.quantitySummary ?? `${tx.totalWeightKg} kg`} total
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-zinc-600">
                        {tx.paymentMethod}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <Badge variant={tx.status === 'Completed' ? 'success' : 'warning'} dot>
                          {tx.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-zinc-900 tabular-nums">
                        ₱{tx.amount.toFixed(2)}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right text-xs text-zinc-400 tabular-nums">
                        {tx.timestamp}
                      </td>
                    </tr>

                    {/* Smoothly animated expandable row detail */}
                    <tr className="border-0">
                      <td colSpan={7} className="p-0">
                        <div className="saas-collapse" data-open={isExpanded}>
                          <div className="saas-collapse-inner">
                            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-100 bg-zinc-50/70 px-10 py-3 text-xs text-zinc-600">
                              <div className="flex flex-wrap items-center gap-6">
                                <div>
                                  <span className="text-[11px] text-zinc-400">Line Items</span>
                                  <div className="font-medium text-zinc-800">{tx.itemsSummary}</div>
                                </div>
                                <div>
                                  <span className="text-[11px] text-zinc-400">Register &amp; Cashier</span>
                                  <div className="font-medium text-zinc-800">
                                    Register 01 · Richie Dadubo
                                  </div>
                                </div>
                                <div>
                                  <span className="text-[11px] text-zinc-400">Dispatch Quantity</span>
                                  <div className="font-medium text-zinc-800 tabular-nums">
                                    {tx.quantitySummary ?? `${tx.totalWeightKg} kg`}
                                  </div>
                                </div>
                              </div>

                              <span className="text-[11px] font-medium text-emerald-700">
                                Receipt #{tx.receiptNo} · {tx.paymentMethod}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  );
}
