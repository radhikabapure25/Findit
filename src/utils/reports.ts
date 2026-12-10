import {
  ITEM_CATEGORIES,
  type CreateReportInput,
  type ItemCategory,
  type ItemReport,
  type ReportFilterOptions,
  type ReportMetrics,
  type ReportType,
  type UpdateReportInput,
} from '../types/findit';

export interface ValidationResult<T> {
  ok: boolean;
  errors: Record<string, string>;
  data?: T;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function validateReportInput(
  raw: Partial<CreateReportInput>,
): ValidationResult<CreateReportInput> {
  const errors: Record<string, string> = {};

  const type = raw.type;
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const category = raw.category;
  const location = typeof raw.location === 'string' ? raw.location.trim() : '';
  const description =
    typeof raw.description === 'string' ? raw.description.trim() : '';
  const contact = typeof raw.contact === 'string' ? raw.contact.trim() : '';
  const dateReported =
    typeof raw.dateReported === 'string' ? raw.dateReported.trim() : '';

  if (type !== 'lost' && type !== 'found') {
    errors.type = 'Please select whether the item is lost or found.';
  }

  if (title.length < 2 || title.length > 60) {
    errors.title = 'Item name is required (2–60 characters).';
  }

  if (!category || !ITEM_CATEGORIES.includes(category as ItemCategory)) {
    errors.category = 'Please select a valid category.';
  }

  if (location.length < 2 || location.length > 80) {
    errors.location = 'Location is required (2–80 characters).';
  }

  if (description.length > 300) {
    errors.description = 'Description must be 300 characters or fewer.';
  }

  if (contact.length < 3 || contact.length > 80) {
    errors.contact = 'Phone number or email is required (3–80 characters).';
  }

  if (!DATE_PATTERN.test(dateReported)) {
    errors.dateReported = 'Please enter a valid date.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    data: {
      type: type as ReportType,
      title,
      category: category as ItemCategory,
      location,
      description,
      contact,
      dateReported,
    },
  };
}

export function validatePartialReportUpdate(
  raw: Partial<UpdateReportInput>,
): ValidationResult<UpdateReportInput> {
  const errors: Record<string, string> = {};
  const data: UpdateReportInput = {};

  if (raw.type !== undefined) {
    if (raw.type !== 'lost' && raw.type !== 'found') {
      errors.type = 'Please select lost or found.';
    } else {
      data.type = raw.type;
    }
  }

  if (raw.title !== undefined) {
    const title = typeof raw.title === 'string' ? raw.title.trim() : '';
    if (title.length < 2 || title.length > 60) {
      errors.title = 'Item name is required (2–60 characters).';
    } else {
      data.title = title;
    }
  }

  if (raw.category !== undefined) {
    if (!ITEM_CATEGORIES.includes(raw.category as ItemCategory)) {
      errors.category = 'Please select a valid category.';
    } else {
      data.category = raw.category;
    }
  }

  if (raw.location !== undefined) {
    const location = typeof raw.location === 'string' ? raw.location.trim() : '';
    if (location.length < 2 || location.length > 80) {
      errors.location = 'Location is required (2–80 characters).';
    } else {
      data.location = location;
    }
  }

  if (raw.description !== undefined) {
    const description =
      typeof raw.description === 'string' ? raw.description.trim() : '';
    if (description.length > 300) {
      errors.description = 'Description must be 300 characters or fewer.';
    } else {
      data.description = description;
    }
  }

  if (raw.contact !== undefined) {
    const contact = typeof raw.contact === 'string' ? raw.contact.trim() : '';
    if (contact.length < 3 || contact.length > 80) {
      errors.contact = 'Phone number or email is required (3–80 characters).';
    } else {
      data.contact = contact;
    }
  }

  if (raw.dateReported !== undefined) {
    const dateReported =
      typeof raw.dateReported === 'string' ? raw.dateReported.trim() : '';
    if (!DATE_PATTERN.test(dateReported)) {
      errors.dateReported = 'Please enter a valid date.';
    } else {
      data.dateReported = dateReported;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, errors: {}, data };
}

export function filterReports(
  reports: readonly ItemReport[],
  options: ReportFilterOptions,
): ItemReport[] {
  const query = (options.search ?? '').trim().toLowerCase();
  const filterTab = options.filterTab ?? 'all';
  const category = options.category ?? 'All';
  const sort = options.sort ?? 'newest';

  const filtered = reports.filter((item) => {
    if (filterTab === 'lost' && (item.type !== 'lost' || item.status !== 'open')) {
      return false;
    }
    if (filterTab === 'found' && (item.type !== 'found' || item.status !== 'open')) {
      return false;
    }
    if (filterTab === 'returned' && item.status !== 'returned') {
      return false;
    }
    if (category && category !== 'All' && item.category !== category) {
      return false;
    }
    if (query) {
      const haystack = [
        item.title,
        item.category,
        item.location,
        item.description,
        item.contact,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'title') {
      return a.title.localeCompare(b.title);
    }
    if (sort === 'oldest') {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function computeReportMetrics(reports: readonly ItemReport[]): ReportMetrics {
  let lostOpen = 0;
  let foundOpen = 0;
  let returned = 0;

  for (const item of reports) {
    if (item.status === 'returned') {
      returned += 1;
    } else if (item.type === 'lost') {
      lostOpen += 1;
    } else {
      foundOpen += 1;
    }
  }

  return {
    total: reports.length,
    lostOpen,
    foundOpen,
    returned,
  };
}

export function formatDisplayDate(isoOrYmd: string): string {
  const normalized = isoOrYmd.includes('T') ? isoOrYmd : `${isoOrYmd}T12:00:00Z`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return isoOrYmd;
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}
