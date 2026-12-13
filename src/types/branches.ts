export interface BranchOption {
  id: string;
  name: string;
  code: string;
  active: boolean;
}

export interface BranchInput extends Omit<BranchOption, 'id'> {
  id?: string;
  address: string;
  contact: string;
  managerId: string;
  employeeIds: string[];
}

// Credentials belong only to the save request, never to a stored branch.
export interface BranchSaveInput extends BranchInput {
  newManager?: { name: string; email: string; password: string };
}

export interface Branch extends BranchInput {
  id: string;
  createdAt: string;
}

export interface TransferInput {
  sourceId: string;
  destinationId: string;
  requestId: string;
  lines: { productId: string; quantity: number }[];
}

export interface StockTransfer extends TransferInput {
  id: string;
  status: 'In transit' | 'Received';
  sentAt: string;
  receivedAt?: string;
  lines: (TransferInput['lines'][number] & { name: string; unit: string })[];
}
