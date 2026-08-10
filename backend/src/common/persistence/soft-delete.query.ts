type DeletedAtConstraint = { deleted_at: null } | { deleted_at: { not: null } };

function combineWhere<TWhere extends object>(
  where: TWhere | undefined,
  constraint: DeletedAtConstraint,
): TWhere {
  if (where === undefined) {
    return { ...constraint } as TWhere;
  }

  return {
    AND: [where, { ...constraint }],
  } as TWhere;
}

export function activeWhere<TWhere extends object>(where?: TWhere): TWhere {
  return combineWhere(where, { deleted_at: null });
}

export function activeUniqueWhere<TWhere extends object>(where: TWhere): TWhere {
  return {
    ...where,
    deleted_at: null,
  };
}

export function deletedWhere<TWhere extends object>(where?: TWhere): TWhere {
  return combineWhere(where, { deleted_at: { not: null } });
}
