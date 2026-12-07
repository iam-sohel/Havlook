"use client";

import { useRouter } from "next/navigation";
import { Pagination } from "@mui/material";
import type { ChangeEvent } from "react";

type ProductPaginationProps = {
  count: number;
  page: number;
};

export default function ProductPagination({
  count,
  page,
}: ProductPaginationProps) {
  const router = useRouter();

  const handleChange = (_event: ChangeEvent<unknown>, value: number) => {
    router.push(
      value === 1 ? "/products" : `/products?page=${value}`,
      { scroll: false },
    );
  };

  return (
    <Pagination
      count={count}
      page={page}
      onChange={handleChange}
      color="primary"
      shape="rounded"
      showFirstButton
      showLastButton
      aria-label="Product catalogue pagination"
    />
  );
}
