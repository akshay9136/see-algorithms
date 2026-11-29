import { Box, Chip, InputAdornment, TextField, IconButton } from '@mui/material';
import { Clear, Search } from '@mui/icons-material';
import { catalogItems } from '@/data/catalog-items';

export const CATEGORIES = [
  'All',
  'Sorting',
  'Graph',
  'String Matching',
  'Data Structures',
  'Advanced Trees',
  'Other',
];

export default function SearchBar({
  searchQuery,
  onSearchChange,
  category,
  setCategory,
}) {
  return (
    <Box
      sx={{
        mb: 3,
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        justifyContent: 'space-between',
        alignItems: { xs: 'stretch', md: 'center' },
        gap: 2,
      }}
    >
      {/* Category Pills */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1,
        }}
      >
        {CATEGORIES.map((cat) => {
          const isSelected = category === cat;
          const count =
            cat === 'All'
              ? catalogItems.length
              : catalogItems.filter((a) => a.category === cat).length;

          return (
            <Chip
              key={cat}
              label={`${cat} (${count})`}
              onClick={() => setCategory(cat)}
              color={isSelected ? 'primary' : 'default'}
              variant={isSelected ? 'filled' : 'outlined'}
              sx={{
                fontWeight: 600,
                fontSize: '0.875rem',
                borderRadius: 2,
                borderColor: isSelected ? 'primary.main' : 'divider',
                bgcolor: isSelected ? 'primary.main' : 'background.paper',
                color: isSelected ? 'white' : 'text.secondary',
              }}
            />
          );
        })}
      </Box>

      {/* Local Search Input */}
      <Box sx={{ minWidth: { xs: '100%', md: 280 } }}>
        <TextField
          fullWidth
          size="small"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filter catalog..."
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search fontSize="small" color="action" />
              </InputAdornment>
            ),
            endAdornment: searchQuery ? (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  onClick={() => onSearchChange('')}
                  edge="end"
                  aria-label="clear filter"
                >
                  <Clear fontSize="small" />
                </IconButton>
              </InputAdornment>
            ) : null,
            sx: {
              borderRadius: 2,
              // background.paper adapts to dark mode automatically
              bgcolor: 'background.paper',
              '& fieldset': { borderColor: 'divider' },
            },
          }}
        />
      </Box>
    </Box>
  );
}
