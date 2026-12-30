import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { trackEvent } from '@/common/analytics';
import {
  Button,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  ListSubheader,
} from '@mui/material';
import { DeleteOutline, ListAlt } from '@mui/icons-material';
import { Spinner } from '@/components/common';
import useCredits from '@/hooks/useCredits';

function ListItems(props) {
  const { savedItems, saveLimit, onSelect, onDelete } = props;

  return (
    <List
      sx={{ minWidth: 300 }}
      subheader={
        <ListSubheader sx={{ fontSize: 16 }}>
          Saved Data Items
          {saveLimit != null && ` (${savedItems?.length ?? 0}/${saveLimit})`}
        </ListSubheader>
      }
    >
      {savedItems?.map((item) => (
        <ListItemButton key={item.id} onClick={() => onSelect(item)}>
          <ListItemText primary={new Date(item.createdAt).toLocaleString()} />
          <IconButton onClick={(e) => onDelete(e, item.id)}>
            <DeleteOutline />
          </IconButton>
        </ListItemButton>
      ))}
    </List>
  );
}

export default function SavedDataList({
  loading,
  onSelect,
  deleteItem,
  ...rest
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { data: session } = useSession();
  const { saveLimit } = useCredits();

  const handleSelect = (item) => {
    setDrawerOpen(false);
    onSelect(JSON.parse(item.data));
    trackEvent('visualization_loaded', { input_source: 'saved' });
  };

  const handleDelete = (e, id) => {
    e.stopPropagation();
    deleteItem(id);
  };

  return (
    <>
      {session && (
        <Button
          onClick={() => setDrawerOpen(true)}
          className="savedDataBtn"
          aria-label="Open Saved Data"
        >
          <ListAlt /> Saved Data
        </Button>
      )}
      {!drawerOpen && <Spinner spinning={loading} />}
      <Drawer
        anchor="right"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        ModalProps={{ keepMounted: true }}
      >
        <ListItems {...rest} saveLimit={saveLimit} onSelect={handleSelect} onDelete={handleDelete} />
        <Spinner spinning={loading} />
      </Drawer>
    </>
  );
}
