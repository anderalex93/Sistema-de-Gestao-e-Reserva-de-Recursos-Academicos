import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import { Controller, useWatch, type Control, type FieldErrors } from 'react-hook-form';

import { WEEKDAY_NAMES } from '@/domain/occupancy';
import { weeklyHoursSummary, type WeeklyHours } from '@/domain/schedule';
import type { ResourceFormInput, ResourceFormOutput } from '@/schemas/forms/catalog';
import { colors } from '@/theme/tokens';

/** 05:00 a 23:30, de meia em meia hora, como na tela de horários do campus. */
const TIMES = Array.from({ length: 38 }, (_, index) => {
  const minutes = 5 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

const labelSx = { mb: 0.75, fontWeight: 700, fontSize: '0.875rem', color: 'text.primary' };

interface ResourceHoursFieldsProps {
  id: string;
  control: Control<ResourceFormInput, unknown, ResourceFormOutput>;
  errors: FieldErrors<ResourceFormInput>;
  campus: WeeklyHours;
}

/** "Segue o campus" ou horário próprio, dia a dia, sempre dentro do horário do campus. */
export function ResourceHoursFields({ id, control, errors, campus }: ResourceHoursFieldsProps) {
  const own = useWatch({ control, name: 'horario_proprio' });
  const days = useWatch({ control, name: 'dias' });
  const daysError = errors.dias?.root?.message ?? errors.dias?.message;

  return (
    <Box component="fieldset" sx={{ border: 0, m: 0, p: 0, minWidth: 0 }}>
      <Typography component="legend" sx={{ ...labelSx, mb: 1 }}>
        Horário de funcionamento
      </Typography>
      <Controller
        control={control}
        name="horario_proprio"
        render={({ field }) => (
          <RadioGroup
            value={field.value ? 'proprio' : 'campus'}
            onChange={(event) => field.onChange(event.target.value === 'proprio')}
          >
            <FormControlLabel
              value="campus"
              control={<Radio />}
              label={`Igual ao do campus (${weeklyHoursSummary(campus)})`}
            />
            <FormControlLabel
              value="proprio"
              control={<Radio />}
              label="Horário próprio deste espaço"
            />
          </RadioGroup>
        )}
      />

      {own && (
        <Box sx={{ mt: 1.5, pl: { sm: 4 } }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Vale sempre dentro do horário do campus: o que passar dele não fica disponível.
          </Typography>
          {daysError && (
            <Typography role="alert" variant="body2" sx={{ color: colors.error, mb: 1 }}>
              {daysError}
            </Typography>
          )}
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {days.map((day, index) => {
              const name = WEEKDAY_NAMES[index + 1] ?? '';
              const label = name.charAt(0).toUpperCase() + name.slice(1);
              const error = errors.dias?.[index]?.fechamento?.message;
              return (
                <Box
                  component="li"
                  key={name}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr 1fr', sm: '96px 110px 1fr 1fr' },
                    gap: 1.5,
                    alignItems: 'center',
                    py: 1,
                    borderTop: index === 0 ? 'none' : 1,
                    borderColor: 'divider',
                  }}
                >
                  <Typography sx={{ fontWeight: 700 }}>{label}</Typography>
                  <Controller
                    control={control}
                    name={`dias.${index}.aberto`}
                    render={({ field }) => (
                      <FormControlLabel
                        sx={{ m: 0 }}
                        control={
                          <Checkbox
                            checked={field.value}
                            onChange={(event) => field.onChange(event.target.checked)}
                            slotProps={{ input: { 'aria-label': `${label}: aberto` } }}
                          />
                        }
                        label="Aberto"
                      />
                    )}
                  />
                  {(['abertura', 'fechamento'] as const).map((part) => (
                    <Controller
                      key={part}
                      control={control}
                      name={`dias.${index}.${part}`}
                      render={({ field }) => (
                        <Box>
                          <Select
                            size="small"
                            fullWidth
                            value={field.value}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            inputRef={field.ref}
                            disabled={!day.aberto}
                            error={part === 'fechamento' && Boolean(error)}
                            inputProps={{
                              'aria-label': `${part === 'abertura' ? 'Abertura' : 'Fechamento'} de ${name}`,
                              'aria-describedby':
                                part === 'fechamento' && error ? `${id}-${index}-erro` : undefined,
                            }}
                          >
                            {TIMES.map((time) => (
                              <MenuItem key={time} value={time}>
                                {time}
                              </MenuItem>
                            ))}
                          </Select>
                          {part === 'fechamento' && error && (
                            <FormHelperText id={`${id}-${index}-erro`} error sx={{ mx: 0 }}>
                              {error}
                            </FormHelperText>
                          )}
                        </Box>
                      )}
                    />
                  ))}
                </Box>
              );
            })}
          </Box>
        </Box>
      )}
    </Box>
  );
}
