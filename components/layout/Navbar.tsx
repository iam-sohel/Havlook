"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

import BrandLogo from "@/components/layout/BrandLogo";

import {
  AppBar,
  Toolbar,
  Box,
  Button,
  IconButton,
  Badge,
  TextField,
  InputAdornment,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Divider,
} from "@mui/material";

import SearchIcon from "@mui/icons-material/Search";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import PersonOutlineIcon from "@mui/icons-material/Person";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import LogoutIcon from "@mui/icons-material/Logout";
import ShoppingBagIcon from "@mui/icons-material/ShoppingBag";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";

import categories from "@/data/categories";

import BottomNav from "./BottomNav";

import useCartStore from "@/store/cartStore";
import useWishlistStore from "@/store/wishlistStore";
import useAuthStore from "@/store/authStore";
/**
 * HAVLOOK — Header / Navbar.
 *
 * Presentation layer only. All business logic is unchanged: cart/wishlist/auth
 * stores, search navigation, logout flow, link targets, and the mobile
 * hamburger drawer behave exactly as before.
 *
 * Desktop hierarchy: Logo → Search → Login/Account → Wishlist → Cart → Sign out.
 * Mobile keeps the hamburger drawer with search stacked below the top row.
 */

/** Outlined icon-button treatment shared by the wishlist / cart / account icons. */
const iconLinkSx = {
  width: 44,
  height: 44,
  color: "text.primary",
  bgcolor: "background.paper",
  border: "1px solid",
  borderColor: "divider",
  borderRadius: 2,
  "&:hover": {
    borderColor: "primary.main",
    bgcolor: "action.hover",
    color: "primary.dark",
  },
} as const;

export default function Navbar() {
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeSearchQuery = searchParams.get("q") ?? "";
  const searchRouteKey = `${pathname}?${searchParams.toString()}`;

  const [lastSyncedSearchRoute, setLastSyncedSearchRoute] =
    useState(searchRouteKey);

  // Reconcile route changes during render so the input follows browser
  // navigation without setting state synchronously inside an effect.
  if (lastSyncedSearchRoute !== searchRouteKey) {
    setLastSyncedSearchRoute(searchRouteKey);
    setSearchQuery(routeSearchQuery);
  }

  const cartItems = useCartStore((state) => state.items);
  const wishlistItems = useWishlistStore((state) => state.items);

  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const logout = useAuthStore((state) => state.logout);

  // Gate auth-dependent UI on hydration so the server render
  // matches the first client paint.
  const isAuthenticated = hasHydrated && Boolean(user);

  const cartCount = cartItems.reduce(
    (total, item) => total + item.quantity,
    0,
  );

  const wishlistCount = wishlistItems.length;

  // Reconcile header badges from the authenticated server cart/wishlist.
  useEffect(() => {
    if (!hasHydrated || !user) return;
    void useCartStore.getState().fetchCart();
    void useWishlistStore.getState().fetchAll();
  }, [hasHydrated, user]);

  const navigateToSearch = () => {
    const trimmed = searchQuery.trim();
    if (trimmed) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/search");
    }
    setMobileMenuOpen(false);
  };

  const handleSearchKey = (
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      navigateToSearch();
    }
  };

  const handleLogout = () => {
    // `logout()` centrally clears auth tokens plus local cart, wishlist,
    // and address state. No server cart call is made here: the session is
    // already gone, so this must be a local-only reset.
    logout();

    setMobileMenuOpen(false);

    // Drop the user back on the home page.
    router.push("/");
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  /* ------------------------------------------------------------------
   * Shared search-field styling — one coherent search treatment for
   * desktop and mobile: a light grey field that clarifies to white with
   * an orange focus ring, plus an orange search action button.
   * ------------------------------------------------------------------ */
  const searchFieldSx = {
    bgcolor: "grey.100",
    borderRadius: 2,
    "& .MuiOutlinedInput-root": {
      color: "text.primary",
      "& fieldset": {
        borderColor: "grey.400",
      },
      "&:hover": {
        bgcolor: "grey.200",
      },
      "&:hover fieldset": {
        borderColor: "grey.300",
      },
      "&.Mui-focused": {
        bgcolor: "background.paper",
      },
      "&.Mui-focused fieldset": {
        borderColor: "primary.main",
        borderWidth: "2px",
      },
    },
    "& .MuiInputBase-input": {
      py: { xs: 1.2, md: 1.5 },
      fontSize: { xs: "0.875rem", md: "0.9375rem" },
    },
    "& .MuiInputBase-input::placeholder": {
      color: "text.secondary",
      opacity: 1,
    },
} as const;

/* Orange action inside the search field — the header's primary affordance. */
  const searchAdornment = (
    <InputAdornment position="end" sx={{ pr: 0.75 }}>
      <IconButton
        onClick={navigateToSearch}
        edge="end"
        aria-label="Search"
        sx={{
          width: 32,
          height: 32,
          borderRadius: 1.5,
          bgcolor: "primary.main",
          color: "primary.contrastText",
          "&:hover": {
            bgcolor: "primary.dark",
          },
        }}
      >
        <SearchIcon sx={{ fontSize: 20 }} />
      </IconButton>
    </InputAdornment>
  );

  return (
    <AppBar
      position="sticky"
      elevation={0}
      sx={{
        bgcolor: "background.paper",
        color: "text.primary",
        borderBottom: "1px solid",
        borderColor: "divider",
        boxShadow: 1,
      }}
    >
      {/* ============================================================
          DESKTOP NAVBAR
          Preserves the existing desktop layout.
          ============================================================ */}
      <Toolbar
        className="havlook-desktop-navbar"
        sx={{
          maxWidth: "1400px",
          width: "100%",
          mx: "auto",
          px: { md: 3 },
          minHeight: { md: 72 },
          alignItems: "center",
          gap: 2.5,
          display: {
            xs: "none",
            md: "flex",
          },
        }}
      >
        {/* Logo */}
<Link
  href="/"
  style={{
    textDecoration: "none",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
  }}
>
  <BrandLogo />
</Link>

        {/* Search — the primary interaction of the header */}
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            maxWidth: 760,
            mx: "auto",
          }}
        >
          <TextField
            fullWidth
            size="small"
            placeholder="Search for Products, Brands and More"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKey}
            sx={searchFieldSx}
            slotProps={{
              input: {
                endAdornment: searchAdornment,
              },
            }}
          />
        </Box>

        {/* Account / Login */}
        <Button
          component={Link}
          href={
            isAuthenticated
              ? "/account"
              : "/login"
          }
          variant="contained"
          disableElevation
          sx={{
            bgcolor: "primary.main",
            color: "primary.contrastText",
            fontWeight: 700,
            borderRadius: 2,
            minHeight: 44,
            px: 2.5,
            flexShrink: 0,
            boxShadow: "none",
            "&:hover": {
              bgcolor: "primary.dark",
              boxShadow: "none",
            },
          }}
        >
          {isAuthenticated ? "Account" : "Login"}
        </Button>

        {/* Wishlist */}
        <Link
          href="/wishlist"
          style={{
            color: "inherit",
            flexShrink: 0,
          }}
        >
          <IconButton sx={iconLinkSx} aria-label="Wishlist">
            <Badge
              badgeContent={wishlistCount}
              color="primary"
            >
              <FavoriteBorderIcon />
            </Badge>
          </IconButton>
        </Link>

        {/* Cart */}
        <Link
          href="/cart"
          style={{
            color: "inherit",
            flexShrink: 0,
          }}
        >
          <IconButton sx={iconLinkSx} aria-label="Cart">
            <Badge
              badgeContent={cartCount}
              color="primary"
            >
              <ShoppingCartIcon />
            </Badge>
          </IconButton>
        </Link>

        {/* Sign Out / Account icon */}
        {isAuthenticated ? (
          <Button
            onClick={handleLogout}
            variant="text"
            startIcon={<LogoutIcon />}
            sx={{
              color: "text.secondary",
              fontWeight: 600,
              minHeight: 44,
              px: 1.5,
              borderRadius: 2,
              flexShrink: 0,
              "&:hover": {
                color: "error.main",
                bgcolor: "error.light",
              },
            }}
            aria-label="Sign out"
          >
            Sign Out
          </Button>
        ) : (
          <IconButton
            component={Link}
            href="/login"
            sx={{
              ...iconLinkSx,
              flexShrink: 0,
            }}
            aria-label="Account"
          >
            <PersonOutlineIcon />
          </IconButton>
        )}
      </Toolbar>

      {/* ============================================================
          MOBILE NAVBAR
          ============================================================ */}
      <Box
        className="havlook-mobile-navbar"
        sx={{
          display: {
            xs: "block",
            md: "none",
          },
          width: "100%",
        }}
      >
        {/* Mobile top row */}
        <Toolbar
          disableGutters
          sx={{
            minHeight: 60,
            px: 1.5,
            display: "flex",
            alignItems: "center",
            gap: 0.75,
          }}
        >
          {/* Hamburger */}
          <IconButton
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            sx={{
              color: "text.primary",
              width: 44,
              height: 44,
              flexShrink: 0,
              "&:hover": {
                bgcolor: "action.hover",
              },
            }}
          >
            <MenuIcon />
          </IconButton>

          {/* Logo */}
          <Link
            href="/"
            style={{
              textDecoration: "none",
              flex: 1,
              minWidth: 0,
            }}
          >
            <BrandLogo fontSize="1.25rem" />
          </Link>

          {/* Wishlist */}
          <Link
            href="/wishlist"
            style={{
              color: "inherit",
              flexShrink: 0,
            }}
          >
            <IconButton sx={iconLinkSx} aria-label="Wishlist">
              <Badge
                badgeContent={wishlistCount}
                color="primary"
              >
                <FavoriteBorderIcon />
              </Badge>
            </IconButton>
          </Link>

          {/* Cart */}
          <Link
            href="/cart"
            style={{
              color: "inherit",
              flexShrink: 0,
            }}
          >
            <IconButton sx={iconLinkSx} aria-label="Cart">
              <Badge
                badgeContent={cartCount}
                color="primary"
              >
                <ShoppingCartIcon />
              </Badge>
            </IconButton>
          </Link>
        </Toolbar>

        {/* Mobile Search */}
        <Box
          sx={{
            px: 1.5,
            pb: 1.5,
          }}
        >
          <TextField
            fullWidth
            size="small"
            placeholder="Search products, brands and more"
            value={searchQuery}
            onChange={(e) =>
              setSearchQuery(e.target.value)
            }
            onKeyDown={handleSearchKey}
            sx={searchFieldSx}
            slotProps={{
              input: {
                endAdornment: searchAdornment,
              },
            }}
          />
        </Box>
      </Box>

      {/* ============================================================
          MOBILE DRAWER
          ============================================================ */}
      <Drawer
        anchor="left"
        open={mobileMenuOpen}
        onClose={closeMobileMenu}
        ModalProps={{
          keepMounted: true,
        }}
        slotProps={{
          paper: {
            sx: {
              width: {
                xs: "84vw",
                sm: 320,
              },
              maxWidth: 320,
            },
          },
        }}
      >
        {/* Drawer Header */}
        <Box
          sx={{
            minHeight: 64,
            px: 2.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            bgcolor: "grey.50",
            borderBottom: "1px solid",
            borderColor: "divider",
          }}
        >
          <Link
            href="/"
            onClick={closeMobileMenu}
            style={{
              textDecoration: "none",
            }}
          >
            <BrandLogo fontSize="1.25rem" />
          </Link>

          <IconButton
            onClick={closeMobileMenu}
            aria-label="Close navigation menu"
          >
            <CloseIcon />
          </IconButton>
        </Box>

        {/* Navigation */}
        <List
          sx={{
            px: 1.5,
            py: 2,
            display: "flex",
            flexDirection: "column",
            gap: 0.5,
          }}
        >
          {/* Account / Login */}
          <ListItem disablePadding>
            <ListItemButton
              component={Link}
              href={
                isAuthenticated
                  ? "/account"
                  : "/login"
              }
              onClick={closeMobileMenu}
              sx={{
                borderRadius: 2,
                minHeight: 48,
                px: 1.5,
                "&:hover": {
                  bgcolor: "action.hover",
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 42,
                  color: "text.primary",
                }}
              >
                <PersonOutlineIcon />
              </ListItemIcon>

              <ListItemText
                primary={
                  isAuthenticated
                    ? "My Account"
                    : "Login"
                }
              />
            </ListItemButton>
          </ListItem>

          {/* Wishlist */}
          <ListItem disablePadding>
            <ListItemButton
              component={Link}
              href="/wishlist"
              onClick={closeMobileMenu}
              sx={{
                borderRadius: 2,
                minHeight: 48,
                px: 1.5,
                "&:hover": {
                  bgcolor: "action.hover",
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 42,
                  color: "text.primary",
                }}
              >
                <Badge
                  badgeContent={wishlistCount}
                  color="error"
                >
                  <FavoriteBorderIcon />
                </Badge>
              </ListItemIcon>

              <ListItemText
                primary="Wishlist"
              />
            </ListItemButton>
          </ListItem>

          {/* Cart */}
          <ListItem disablePadding>
            <ListItemButton
              component={Link}
              href="/cart"
              onClick={closeMobileMenu}
              sx={{
                borderRadius: 2,
                minHeight: 48,
                px: 1.5,
                "&:hover": {
                  bgcolor: "action.hover",
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 42,
                  color: "text.primary",
                }}
              >
                <Badge
                  badgeContent={cartCount}
                  color="error"
                >
                  <ShoppingCartIcon />
                </Badge>
              </ListItemIcon>

              <ListItemText
                primary="Cart"
              />
            </ListItemButton>
          </ListItem>

          {/* Customer category navigation */}
          <Divider sx={{ my: 1 }} />
          <ListSubheader
            disableSticky
            sx={{
              px: 1.5,
              py: 0.5,
              bgcolor: "transparent",
              color: "text.secondary",
              fontSize: "0.7rem",
              fontWeight: 700,
              letterSpacing: "0.06em",
              lineHeight: 1.8,
              textTransform: "uppercase",
            }}
          >
            Shop by category
          </ListSubheader>
          {categories.map((category) => (
            <ListItem key={category.slug} disablePadding>
              <ListItemButton
                component={Link}
                href={`/category/${category.slug}`}
                onClick={closeMobileMenu}
                sx={{
                  borderRadius: 2,
                  minHeight: 44,
                  px: 1.5,
                  "&:hover": { bgcolor: "action.hover" },
                }}
              >
                <ListItemIcon sx={{ minWidth: 42, color: "text.secondary" }}>
                  <CategoryOutlinedIcon />
                </ListItemIcon>
                <ListItemText primary={category.title} />
              </ListItemButton>
            </ListItem>
          ))}

          {/* Account-specific links */}
          {isAuthenticated && (
            <>
              <Divider sx={{ my: 1 }} />

              <ListItem disablePadding>
                <ListItemButton
                  component={Link}
                  href="/account/orders"
                  onClick={closeMobileMenu}
                  sx={{
                    borderRadius: 2,
                    minHeight: 48,
                    px: 1.5,
                    "&:hover": {
                      bgcolor: "action.hover",
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 42,
                      color: "text.secondary",
                    }}
                  >
                    <ShoppingBagIcon />
                  </ListItemIcon>

                  <ListItemText
                    primary="My Orders"
                  />
                </ListItemButton>
              </ListItem>

              <ListItem disablePadding>
                <ListItemButton
                  component={Link}
                  href="/account"
                  onClick={closeMobileMenu}
                  sx={{
                    borderRadius: 2,
                    minHeight: 48,
                    px: 1.5,
                    "&:hover": {
                      bgcolor: "action.hover",
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 42,
                      color: "text.secondary",
                    }}
                  >
                    <LocationOnIcon />
                  </ListItemIcon>

                  <ListItemText
                    primary="My Addresses"
                  />
                </ListItemButton>
              </ListItem>

              <Divider sx={{ my: 1 }} />

              {/* Sign Out */}
              <ListItem disablePadding>
                <ListItemButton
                  onClick={handleLogout}
                  sx={{
                    borderRadius: 2,
                    minHeight: 48,
                    px: 1.5,
                    "&:hover": {
                      bgcolor: "error.light",
                    },
                  }}
                >
                  <ListItemIcon
                    sx={{
                      minWidth: 42,
                      color: "error.main",
                    }}
                  >
                    <LogoutIcon />
                  </ListItemIcon>

                  <ListItemText
                    primary="Sign Out"
                    slotProps={{
                      primary: {
                        sx: {
                          color: "error.main",
                          fontWeight: 600,
                        },
                      },
                    }}
                  />
                </ListItemButton>
              </ListItem>
            </>
          )}
        </List>
      </Drawer>

      {/* ============================================================
          MOBILE BOTTOM NAVIGATION
          Shown on mobile only; hidden on desktop (md+).
          ============================================================ */}
      <BottomNav className="havlook-mobile-bottom-nav" />
    </AppBar>
  );
}