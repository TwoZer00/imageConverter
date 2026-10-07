import { PropTypes } from 'prop-types'
import { useState } from 'react'
import { TextField, InputAdornment, IconButton } from '@mui/material'
import { Close } from '@mui/icons-material'

const InputFilename = ({ file, index, placeholder }) => {
  const [, setFiles] = file
  const [filename, setFilename] = useState('')
  const [focused, setFocused] = useState(false)

  const handleChange = (e) => {
    const val = e.target.value
    setFilename(val)
    setFiles(prev => { const temp = [...prev]; if (val) temp[index].newName = val; else delete temp[index].newName; return temp })
  }

  const handleClear = () => {
    setFilename('')
    setFiles(prev => { const temp = [...prev]; delete temp[index].newName; return temp })
  }

  return (
    <TextField fullWidth
      sx={{ '& .MuiInput-root:hover:not(.Mui-disabled,.Mui-error):before': { border: 'none' }, '& .MuiInput-root:before': { border: 'none' } }}
      InputProps={{
        readOnly: !focused && !filename,
        endAdornment: filename ? (
          <InputAdornment position='end'>
            <IconButton size='small' onClick={handleClear}><Close /></IconButton>
          </InputAdornment>
        ) : undefined
      }}
      inputProps={{ autoComplete: 'off' }}
      value={filename}
      placeholder={placeholder}
      onChange={handleChange}
      variant='standard'
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    />
  )
}
InputFilename.propTypes = {
  file: PropTypes.array.isRequired,
  index: PropTypes.number.isRequired,
  placeholder: PropTypes.string
}

export default InputFilename
