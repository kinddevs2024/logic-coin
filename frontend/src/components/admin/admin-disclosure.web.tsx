import type { PropsWithChildren } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Typography } from "@mui/material";
import ExpandMore from "@mui/icons-material/ExpandMore";

export function AdminDisclosure({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <Accordion disableGutters variant="outlined" sx={{ borderRadius: "12px !important", "&::before": { display: "none" } }}>
      <AccordionSummary expandIcon={<ExpandMore fontSize="small" />} sx={{ minHeight: 44, "& .MuiAccordionSummary-content": { my: 1 } }}>
        <Typography variant="body2" fontWeight={650}>{title}</Typography>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0, display: "flex", flexDirection: "column", gap: 1.25 }}>
        {children}
      </AccordionDetails>
    </Accordion>
  );
}
