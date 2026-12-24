"use client";

import Image from "next/image";
import Link from "next/link";
import { Box, Card, Stack, Typography } from "@mui/material";

import categories from "@/data/categories";

export default function CategoryBar() {
  return (
    <Box
      component="nav"
      aria-label="Shop by category"
      sx={{
        width: "calc(100% - 24px)",
        maxWidth: 1440,
        mx: "auto",
        bgcolor: "background.paper",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: { xs: 2.5, sm: 3 },
        px: { xs: 1, sm: 2 },
        py: { xs: 1, sm: 1.5 },
        boxShadow: { xs: 0, sm: "0 5px 18px rgba(32, 32, 32, 0.04)" },
        overflowX: "auto",
        overflowY: "hidden",
        maxWidth: "calc(100% - 24px)",
        WebkitOverflowScrolling: "touch",
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
        "& .category-link": {
          display: "block",
          flexShrink: 0,
          color: "inherit",
          textDecoration: "none",
          borderRadius: 3,
        },
        "& .category-link:focus-visible": {
          outline: "2px solid",
          outlineColor: "primary.main",
          outlineOffset: 3,
        },
      }}
    >
      <Stack
        direction="row"
        spacing={{ xs: 0.5, sm: 1.25 }}
        sx={{
          width: "max-content",
          minWidth: "100%",
          justifyContent: { xs: "flex-start", sm: "space-between" },
          pb: 0.25,
        }}
      >
        {categories.map((category) => (
          <Link
            key={category.slug}
            href={`/category/${category.slug}`}
            className="category-link"
            aria-label={`Shop ${category.title}`}
          >
            <Card
              elevation={0}
              sx={{
                width: { xs: 76, sm: 104, md: 110 },
                height: "100%",
                borderRadius: 2.5,
                bgcolor: "transparent",
                transition: "background-color 180ms ease, transform 180ms ease",
                "&:hover": {
                  bgcolor: "rgba(241, 90, 41, 0.055)",
                  transform: "translateY(-2px)",
                },
                "@media (prefers-reduced-motion: reduce)": {
                  transition: "none",
                  "&:hover": { transform: "none" },
                },
              }}
            >
              <Stack
                spacing={0.75}
                sx={{
                  height: "100%",
                  alignItems: "center",
                  justifyContent: "center",
                  py: { xs: 0.75, sm: 1 },
                  px: 0.25,
                }}
              >
                <Box
                  sx={{
                    width: { xs: 48, sm: 58 },
                    height: { xs: 48, sm: 58 },
                    flexShrink: 0,
                    display: "grid",
                    placeItems: "center",
                    borderRadius: "50%",
                    bgcolor: "grey.100",
                    border: "1px solid",
                    borderColor: "divider",
                    transition: "border-color 180ms ease, background-color 180ms ease",
                    ".category-link:hover &": {
                      bgcolor: "rgba(241, 90, 41, 0.1)",
                      borderColor: "rgba(241, 90, 41, 0.35)",
                    },
                    "@media (prefers-reduced-motion: reduce)": {
                      transition: "none",
                    },
                  }}
                >
                  <Image
                    src={category.image}
                    alt=""
                    width={38}
                    height={38}
                    sizes="38px"
                    style={{ objectFit: "contain" }}
                  />
                </Box>
                <Typography
                  component="span"
                  sx={{
                    width: "100%",
                    fontWeight: 650,
                    color: "text.primary",
                    textAlign: "center",
                    fontSize: { xs: "0.7rem", sm: "0.78rem" },
                    lineHeight: 1.25,
                    overflowWrap: "anywhere",
                  }}
                >
                  {category.title}
                </Typography>
              </Stack>
            </Card>
          </Link>
        ))}
      </Stack>
    </Box>
  );
}
